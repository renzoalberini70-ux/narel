// ─────────────────────────────────────────────────────────────
// Base de datos de la tienda: Supabase. SOLO SERVIDOR.
//
// Arma el mismo objeto `Db` que usan las pantallas del panel y la tienda, así
// ninguna página cambia según de dónde vengan los datos.
//   readDb()        → todo (pedidos incluidos), con la sesión del admin. Lo usa el panel.
//   getStorefront() → lo público, sin sesión y cacheado. Lo usa la tienda.
// Las escrituras van por app/panel/actions.ts (funciones admin_* de la base).
// ─────────────────────────────────────────────────────────────
import { activeMix, cardPrices, type MixedCombo } from '@/lib/combos';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createClient as createAnonClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabase/env';
import { createClient as createSessionClient } from './supabase/server';
import type { Database } from './supabase/types';
import { MAX_QTY, type Product } from './catalog';
import {
  sellableStock,
  stockKey,
  type CategoryDef,
  type Db,
  type DbProduct,
  type HomeConfig,
  type Order,
  type ReturnRequest,
  type Settings,
  type Storefront,
} from './store-types';
import { STUDIO_FALLBACK, isPhotoSection, type StudioPhotos } from './studio';

type Client = SupabaseClient<Database>;

/** Tag de caché de la tienda: el panel lo invalida al guardar (revalidateTag). */
export const STORE_TAG = 'store';
/** Segundos máximos que la tienda puede mostrar datos viejos si algo no invalidó la caché. */
export const STORE_REVALIDATE = 60;

const DEFAULT_HOME: Omit<HomeConfig, 'videoDropId' | 'featuredSetId' | 'content'> = {
  banner: true,
  promos: true,
  videoDrop: true,
  featuredSet: true,
  catalog: true,
  lookbook: true,
  instagram: true,
};

// columnas que la tienda (anon) puede leer — sin costo, SKU ni alias/CBU
const PUBLIC_PRODUCT_COLS =
  'id, slug, name, variant, description, details, price, compare_at, installments, model3d_url, active, added_at, created_at, updated_at';
const PUBLIC_SETTINGS_COLS =
  'transfer_discount, new_days, free_shipping_from, max_installments, low_stock_threshold, announcements, shipping_methods, home_sections, home_content, featured_set_id, video_drop_id, whatsapp_number, whatsapp_display, instagram_url, instagram_handle';

const productSelect = (cols: string) => `
  ${cols},
  category:categories(slug),
  promo:promos(slug),
  media:product_media(kind, url, position),
  variants:product_variants(id, group_label, group_position, size, position, stock),
  set_items:product_set_items!set_id(group_label, position, item:products!item_id(id, variants:product_variants(size, position, stock)))
`;

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const byPos = (a: Row, b: Row) => a.position - b.position;
const num = (v: unknown) => Number(v ?? 0);

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`No se pudo leer ${what}: ${res.error.message}`);
  return res.data as T;
}

// ── mapeos fila → tipos del panel ───────────────────────────

function toDbProduct(p: Row): DbProduct {
  const media = [...(p.media ?? [])].sort(byPos);
  const setItems = [...(p.set_items ?? [])].sort(byPos);
  const stock: Record<string, number> = {};
  let sizeGroups: DbProduct['sizeGroups'];

  if (setItems.length > 0) {
    // conjunto: un grupo por prenda, con los talles y el stock de esa prenda
    sizeGroups = setItems.map((si: Row) => {
      const vs = [...(si.item?.variants ?? [])].sort(byPos);
      for (const v of vs) stock[stockKey(si.group_label, v.size)] = v.stock;
      return { label: si.group_label, sizes: vs.map((v: Row) => v.size) };
    });
  } else {
    const groups = new Map<string, { pos: number; vs: Row[] }>();
    for (const v of p.variants ?? []) {
      const g = groups.get(v.group_label) ?? { pos: v.group_position, vs: [] as Row[] };
      g.vs.push(v);
      groups.set(v.group_label, g);
      stock[stockKey(v.group_label, v.size)] = v.stock;
    }
    sizeGroups = [...groups.entries()]
      .sort((a, b) => a[1].pos - b[1].pos)
      .map(([label, g]) => ({ label, sizes: g.vs.sort(byPos).map((v) => v.size) }));
  }

  const videos = media.filter((m: Row) => m.kind === 'video').map((m: Row) => m.url);
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    variant: p.variant,
    description: p.description,
    ...(p.details?.length ? { details: p.details } : {}),
    category: p.category?.slug ?? '',
    price: num(p.price),
    ...(p.compare_at != null ? { compareAt: num(p.compare_at) } : {}),
    ...(p.installments ? { installments: p.installments } : {}),
    ...(p.cost != null ? { cost: num(p.cost) } : {}),
    ...(p.sku ? { sku: p.sku } : {}),
    ...(p.promo?.slug ? { promoId: p.promo.slug } : {}),
    ...(p.model3d_url ? { model3d: p.model3d_url } : {}),
    images: media.filter((m: Row) => m.kind === 'image').map((m: Row) => m.url),
    ...(videos.length ? { videos } : {}),
    sizeGroups,
    stock,
    ...(setItems.length ? { includes: setItems.filter((si: Row) => si.item).map((si: Row) => si.item.id) } : {}),
    addedAt: p.added_at,
    visible: p.active,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

function toSettings(s: Row): Settings {
  return {
    transferDiscount: num(s.transfer_discount),
    freeShippingFrom: num(s.free_shipping_from),
    maxInstallments: s.max_installments,
    newDays: s.new_days,
    lowStockThreshold: s.low_stock_threshold,
    whatsappNumber: s.whatsapp_number,
    whatsappDisplay: s.whatsapp_display,
    instagramUrl: s.instagram_url,
    instagramHandle: s.instagram_handle,
    announcements: s.announcements ?? [],
    shippingMethods: (s.shipping_methods ?? []).map((m: Row) => ({
      id: String(m.id),
      label: String(m.label),
      price: num(m.price),
      ...(m.pickup ? { pickup: true } : {}),
      ...(Array.isArray(m.zones) ? { zones: (m.zones as unknown[]).slice(0, 5).map((z) => (z === null || z === undefined || z === '' ? null : num(z))) } : {}),
    })),
    transferInfo: s.transfer_info ?? '',
    ownerName: s.owner_name ?? 'Narel',
  };
}

const who = (e: Row) => (e.author ? ` · ${e.author.name || e.author.email}` : '');

function toOrder(o: Row): Order {
  return {
    id: o.id,
    code: o.code,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    origin: o.origin,
    status: o.status,
    paymentMethod: o.payment_method,
    customer: { name: o.customer_name, phone: o.customer_phone, email: o.customer_email, dni: o.customer_dni },
    shipping: {
      methodId: o.shipping_method_id,
      methodLabel: o.shipping_method_label,
      pickup: o.shipping_pickup,
      address: o.shipping_address,
      city: o.shipping_city,
      province: o.shipping_province,
      zip: o.shipping_zip,
      cost: num(o.shipping_cost),
      tracking: o.tracking,
    },
    items: [...(o.items ?? [])].sort(byPos).map((i: Row) => ({
      productId: i.product_id ?? '',
      name: i.name,
      variant: i.variant,
      ...(i.image ? { image: i.image } : {}),
      size: i.size_label,
      stockKeys: (i.units ?? []).map((u: Row) => stockKey(u.group_label, u.size)),
      qty: i.qty,
      unitPrice: num(i.unit_price),
    })),
    priceRules: o.price_rules === 2 ? 2 : 1,
    discountPct: num(o.discount_pct),
    comboDiscount: num(o.combo_discount),
    fixedCharge: num(o.fixed_charge),
    quote: {
      subtotal: num(o.subtotal),
      comboList: num(o.combo_list),
      comboTotal: num(o.combo_total),
      comboCredit: num(o.combo_credit),
      comboDebit: num(o.combo_debit),
      fixedList: num(o.fixed_list),
      fixedCash: num(o.fixed_cash),
      fixedCredit: num(o.fixed_credit),
      fixedDebit: num(o.fixed_debit),
    },
    extraDiscount: num(o.extra_discount),
    subtotal: num(o.subtotal),
    total: num(o.total),
    note: o.note,
    internalNote: o.internal_note,
    stockApplied: o.stock_applied,
    history: [...(o.events ?? [])]
      .sort((a: Row, b: Row) => b.id - a.id)
      .map((e: Row) => ({ at: e.created_at, text: e.text + who(e) })),
    payments: [...(o.payments ?? [])]
      .sort((a: Row, b: Row) => (a.updated_at < b.updated_at ? 1 : -1))
      .map((p: Row) => ({
        providerId: p.provider_id,
        status: p.status,
        statusDetail: p.status_detail,
        method: p.method,
        type: p.type,
        installments: p.installments,
        amount: num(p.amount),
        ticketUrl: p.ticket_url,
        updatedAt: p.updated_at,
      })),
    paidAt: o.paid_at ?? null,
  };
}

function toReturn(r: Row): ReturnRequest {
  return {
    id: r.id,
    code: r.code,
    createdAt: r.created_at,
    name: r.name,
    email: r.email,
    phone: r.phone,
    dni: r.dni,
    orderCode: r.order_code,
    purchaseDate: r.purchase_date ?? '',
    reason: r.reason,
    status: r.status,
    internalNote: r.internal_note,
    history: [...(r.events ?? [])]
      .sort((a: Row, b: Row) => b.id - a.id)
      .map((e: Row) => ({ at: e.created_at, text: e.text + who(e) })),
  };
}

// ── lectura ─────────────────────────────────────────────────

const surcharges = (p: Row) => ({ creditSurcharge: num(p.credit_surcharge), debitSurcharge: num(p.debit_surcharge) });

function toMix(m: Row | null, promos: Row[]): MixedCombo | undefined {
  const slug = (id: string) => promos.find((p) => p.id === id)?.slug;
  const [a, b] = [slug(m?.promo_a), slug(m?.promo_b)];
  if (!m || !a || !b) return undefined;
  return { title: m.title, a, b, total: num(m.total), card: cardPrices(num(m.total), surcharges(m)), visible: m.active, ...surcharges(m) };
}

async function loadCatalog(sb: Client, admin: boolean) {
  const [settings, categories, promos, mixed, products] = await Promise.all([
    sb.from('store_settings').select(admin ? '*' : PUBLIC_SETTINGS_COLS).single(),
    sb.from('categories').select('slug, name, active, default_sizes').order('position').order('created_at'),
    sb.from('promos').select('*').order('position'),
    sb.from('mixed_combo').select('*').maybeSingle(),
    sb.from('products').select(productSelect(admin ? '*' : PUBLIC_PRODUCT_COLS)).order('added_at', { ascending: false }).limit(5000),
  ]);
  const s = must<Row>(settings as never, 'la configuración');
  // base sin migrar (todavía no existe la tabla): sin combo mixto. Cualquier otro error corta, como en el resto.
  if (mixed.error && !['42P01', 'PGRST205'].includes(mixed.error.code)) throw new Error(`No se pudo leer el combo mixto: ${mixed.error.message}`);
  return {
    settings: toSettings(s),
    home: {
      ...DEFAULT_HOME,
      ...(s.home_sections ?? {}),
      videoDropId: s.video_drop_id ?? '',
      featuredSetId: s.featured_set_id ?? '',
      content: { drop: s.home_content?.drop ?? {}, set: s.home_content?.set ?? {}, ...(s.home_content?.clock ? { clock: s.home_content.clock } : {}) },
    } as HomeConfig,
    categories: must<Row[]>(categories as never, 'las categorías').map(
      (c): CategoryDef => ({ id: c.slug, label: c.name, visible: c.active, sizes: c.default_sizes ?? [] }),
    ),
    promos: must<Row[]>(promos as never, 'los combos').map((p) => ({
      id: p.slug,
      qty: p.qty,
      title: p.title,
      kicker: p.kicker ?? '',
      total: num(p.total),
      image: p.image_url ?? '',
      ...(p.image_position ? { imagePosition: p.image_position } : {}),
      ...(p.gallery?.length ? { gallery: p.gallery } : {}),
      ...(p.fixed_price ? { fixedPrice: true } : {}),
      ...surcharges(p),
      card: cardPrices(num(p.total), surcharges(p)),
      visible: p.active,
    })),
    mix: toMix(mixed.data, (promos.data ?? []) as Row[]),
    products: must<Row[]>(products as never, 'los productos')
      .map(toDbProduct)
      .map((p) => {
        const promo = (promos.data as Row[]).find((x) => x.slug === p.promoId && x.fixed_price);
        return promo ? { ...p, fixedPrice: true, card: cardPrices(p.price, surcharges(promo)) } : p;
      }),
  };
}

/** Toda la base, con la sesión del admin (RLS). Para el panel. */
export async function readDb(): Promise<Db> {
  const sb = createSessionClient();
  const [catalog, orders, returns] = await Promise.all([
    loadCatalog(sb, true),
    sb
      .from('orders')
      .select('*, items:order_items(*, units:order_item_units(group_label, size)), events:order_events(id, text, created_at, author:profiles(name, email)), payments(*)')
      .order('created_at', { ascending: false })
      .limit(5000),
    sb
      .from('return_requests')
      .select('*, events:return_events(id, text, created_at, author:profiles(name, email))')
      .order('created_at', { ascending: false })
      .limit(5000),
  ]);
  const orderRows = must<Row[]>(orders as never, 'los pedidos');
  // comprobantes de transferencia: links temporales (el bucket es privado)
  const receipts = orderRows.filter((o) => o.receipt_path).map((o) => o.receipt_path as string);
  const signed = new Map<string, string>();
  if (receipts.length) {
    const { data } = await sb.storage.from('receipts').createSignedUrls(receipts, 60 * 60);
    for (const s of data ?? []) if (s.path && s.signedUrl) signed.set(s.path, s.signedUrl);
  }
  return {
    version: 1,
    ...catalog,
    orders: orderRows.map((o) => ({ ...toOrder(o), hasReceipt: !!o.receipt_path, ...(signed.has(o.receipt_path) ? { receiptUrl: signed.get(o.receipt_path) } : {}) })),
    returns: must<Row[]>(returns as never, 'los arrepentimientos').map(toReturn),
  };
}

// ── storefront ──────────────────────────────────────────────

export function toStoreProduct(p: DbProduct): Product {
  const { stock, visible: _v, cost: _c, sku: _k, createdAt: _cr, updatedAt: _u, ...rest } = p;
  return {
    ...rest,
    sizeGroups: p.sizeGroups.map((g) => ({
      label: g.label,
      sizes: g.sizes,
      soldOut: g.sizes.filter((s) => (stock[stockKey(g.label, s)] ?? 0) <= 0),
      left: Object.fromEntries(g.sizes.map((s) => [s, Math.max(0, Math.min(MAX_QTY, stock[stockKey(g.label, s)] ?? 0))])),
    })),
    soldOut: sellableStock(p) <= 0,
  };
}

/** Productos que se pueden mostrar: visibles, con foto y con la categoría visible. */
export function isPublished(p: DbProduct, db: Pick<Db, 'categories'>) {
  const cat = db.categories.find((c) => c.id === p.category);
  return p.visible && p.images.length > 0 && (!cat || cat.visible);
}

/** Anuncio del 2x1: "Sector 2x1 activo" o un combo tipo "2 Baggies x $58.000". */
const isPromoAnnouncement = (a: string) => /2\s*x\s*1/i.test(a) || /^\s*\d+\s.+\sx\s*\$/i.test(a);

export function buildStorefront(db: Omit<Db, 'orders' | 'returns' | 'version'>): Storefront {
  const { transferInfo: _t, ownerName: _o, ...settings } = db.settings;
  // Sector 2x1 apagado desde el panel: la tienda no ve ningún combo (sección, etiquetas, filtros ni anuncios)
  const promosOn = db.home.promos;
  // los recargos no salen a la tienda: solo los precios finales
  const promos = db.promos.map(({ creditSurcharge: _cs, debitSurcharge: _ds, ...p }) => (promosOn ? p : { ...p, visible: false }));
  const mix = activeMix(db.mix, promos);
  return {
    products: db.products
      .filter((p) => isPublished(p, db))
      .map(toStoreProduct)
      // sin su combo a la vista la prenda no dice "2x1", pero si es de precio fijo lo sigue siendo
      .map((p) => (promos.some((x) => x.visible && x.id === p.promoId) ? p : { ...p, promoId: undefined })),
    categories: db.categories,
    promos,
    ...(mix ? { mix: { title: mix.title, a: mix.a, b: mix.b, total: mix.total, card: mix.card, visible: true } } : {}),
    home: db.home,
    settings: promosOn ? settings : { ...settings, announcements: settings.announcements.filter((a) => !isPromoAnnouncement(a)) },
  };
}

/**
 * Cliente sin sesión (rol anon): para la tienda pública, los formularios públicos y la pasarela de pago.
 * Siempre lee en vivo (`no-store`): si no, Next guarda las respuestas en su caché de fetch y, por ejemplo,
 * la página del pedido mostraría un estado de pago viejo. Lo que sí se cachea (la tienda) va por unstable_cache.
 */
export function publicClient(): Client {
  return createAnonClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}

/**
 * Cliente sin sesión para lo que la tienda guarda en caché (unstable_cache).
 * NO puede leer con `no-store`: cuando Next regenera una página estática (por ejemplo después de que
 * el panel guarda un producto), una lectura `no-store` corta la regeneración con "Dynamic server usage"
 * y la tienda da error 500. Lee con el mismo tag que el panel invalida al guardar, así que no muestra datos viejos.
 */
function storeClient(): Client {
  return createAnonClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, next: { tags: [STORE_TAG], revalidate: STORE_REVALIDATE } }) },
  });
}

const cachedStorefront = unstable_cache(async () => buildStorefront(await loadCatalog(storeClient(), false)), ['narel-storefront'], {
  revalidate: STORE_REVALIDATE,
  tags: [STORE_TAG],
});

/** Datos de la tienda (se cachean; el panel los invalida al guardar). */
export const getStorefront = cache(() => cachedStorefront());

// ── ids ─────────────────────────────────────────────────────

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomCode(len = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

// ── book del estudio y la barbería ──────────────────────────

async function loadStudioPhotos(sb: Client): Promise<StudioPhotos> {
  const res = await sb.from('studio_photos').select('id, section, url, alt, position').order('position').order('created_at');
  // si la tabla todavía no existe (base sin migrar), la web sigue mostrando las fotos de fábrica
  if (res.error) {
    console.error(`No se pudieron leer las fotos del estudio: ${res.error.message}`);
    return STUDIO_FALLBACK;
  }
  const out: StudioPhotos = { estudio: [], barberia: [], lookbook: [] };
  for (const r of res.data ?? []) if (isPhotoSection(r.section)) out[r.section].push({ id: r.id, url: r.url, alt: r.alt });
  return out;
}

const cachedStudio = unstable_cache(() => loadStudioPhotos(storeClient()), ['narel-studio'], {
  revalidate: STORE_REVALIDATE,
  tags: [STORE_TAG],
});

/** Fotos del book para la tienda (cacheadas; el panel las invalida al guardar). */
export const getStudioPhotos = cache(() => cachedStudio());

/** Fotos del book con la sesión del admin, sin caché. Para el panel. */
export const readStudioPhotos = () => loadStudioPhotos(createSessionClient());
