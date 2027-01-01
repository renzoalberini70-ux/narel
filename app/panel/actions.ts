'use server';

import { redirect } from 'next/navigation';
import { revalidatePath, revalidateTag } from 'next/cache';
import { STORE_TAG, readDb } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/session';
import { createClient } from '@/lib/supabase/server';
import { SUPABASE_URL } from '@/lib/supabase/env';
import { rateLimit } from '@/lib/rate-limit';
import type { ItemInput } from '@/lib/admin/orders';
import { isRealSize, planImport, sortSizes, type ImportLine, type ImportOptions } from '@/lib/admin/importer';
import {
  ORDER_STATUS_LABEL,
  RETURN_STATUS_LABEL,
  HOME_MEDIA_MAX,
  normName,
  slugify,
  stockKey,
  type DbProduct,
  type HomeContent,
  type Order,
  type OrderOrigin,
  type OrderStatus,
  type PaymentMethodId,
  type PromoDef,
  type ReturnStatus,
  type Settings,
  type SizeGroupDef,
  type StockMap,
} from '@/lib/store-types';
import { validateDropClock, type DropClockConfig } from '@/lib/drop-clock';
import type { MixedCombo } from '@/lib/combos';
import { isPhotoSection, type PhotoSection } from '@/lib/studio';

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

type Sb = Awaited<ReturnType<typeof requireAdmin>>['supabase'];

/** Corre una acción del panel: verifica que sea admin, captura errores y refresca tienda + panel. */
async function run<T extends object>(fn: (sb: Sb) => Promise<T>, opts: { superOnly?: boolean } = {}): Promise<ActionResult<T>> {
  const { supabase, isSuper } = await requireAdmin();
  // mismo mensaje que la base: el dueño no tiene por qué enterarse de que hay otro nivel
  if (opts.superOnly && !isSuper) return { ok: false, error: 'No autorizado' };
  try {
    const r = await fn(supabase);
    revalidateTag(STORE_TAG);
    revalidatePath('/', 'layout');
    return { ok: true, ...r };
  } catch (e) {
    return { ok: false, error: (e as Error).message || 'Algo salió mal' };
  }
}

/** Acciones de secciones que solo ven los superadmins. */
const SUPER = { superOnly: true };

/** Corta con el mensaje de la base (ya viene en castellano) si la operación falló. */
function must<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const str = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max);
const money = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/** Fotos y videos válidos: archivos del sitio (/images/...) o del bucket de Supabase. */
const STORAGE_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/`;
const isMediaUrl = (u: unknown): u is string => typeof u === 'string' && (u.startsWith('/') || u.startsWith(STORAGE_PREFIX));

// ── sesión ──────────────────────────────────────────────────

export async function login(_prev: { error: string }, form: FormData): Promise<{ error: string }> {
  if (!rateLimit('login', 8, 10 * 60 * 1000)) return { error: 'Demasiados intentos. Esperá unos minutos.' };
  const email = str(form.get('email'), 160);
  const password = String(form.get('password') ?? '');
  if (!email || !password) return { error: 'Completá mail y contraseña' };

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Mail o contraseña incorrectos' };

  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (!isAdmin) {
    await supabase.auth.signOut();
    return { error: 'Tu usuario no tiene permiso para entrar al panel' };
  }
  const next = String(form.get('next') ?? '');
  redirect(next.startsWith('/panel') ? next : '/panel');
}

export async function logout() {
  await createClient().auth.signOut();
  redirect('/panel/login');
}

// ── productos ───────────────────────────────────────────────

export type ProductInput = {
  id?: string;
  name: string;
  variant: string;
  category: string;
  addedAt: string;
  description: string;
  details: string[];
  price: number;
  compareAt?: number | null;
  cost?: number | null;
  installments?: number | null;
  promoId?: string | null;
  sku?: string;
  visible: boolean;
  images: string[];
  videos: string[];
  sizeGroups: SizeGroupDef[];
  stock: StockMap;
  includes: string[];
};

function cleanGroups(groups: SizeGroupDef[], isSet: boolean): SizeGroupDef[] {
  const out = (groups ?? []).map((g) => ({
    label: str(g.label, 30) || 'Talle',
    sizes: Array.from(new Set((g.sizes ?? []).map((s) => str(s, 12).toUpperCase()).filter(Boolean))),
  }));
  if (isSet) return out; // en un conjunto los talles salen de cada prenda: solo importan los nombres
  const filled = out.filter((g) => g.sizes.length > 0);
  if (filled.length === 0) throw new Error('Cargá al menos un talle');
  if (new Set(filled.map((g) => g.label)).size !== filled.length) throw new Error('Hay dos grupos de talles con el mismo nombre');
  return filled;
}

/** Arma lo que recibe admin_save_product() en la base. */
function productPayload(input: ProductInput) {
  const name = str(input.name, 120);
  if (!name) throw new Error('Falta el nombre');
  // una prenda OCULTA puede quedar sin precio (la importación las crea así para completarlas después)
  if (!money(input.price) && input.visible) throw new Error('Falta el precio');
  const isSet = (input.includes ?? []).length > 0;
  const variant = str(input.variant, 120);
  return {
    id: input.id || null,
    name,
    variant,
    slugBase: slugify(`${name} ${variant}`),
    category: input.category,
    addedAt: input.addedAt || null,
    description: str(input.description, 3000),
    details: (input.details ?? []).map((d) => str(d, 200)).filter(Boolean),
    price: money(input.price),
    compareAt: input.compareAt ? money(input.compareAt) : null,
    cost: input.cost ? money(input.cost) : null,
    installments: input.installments ? Math.floor(Number(input.installments)) : null,
    promoId: input.promoId || null,
    sku: str(input.sku, 60),
    visible: !!input.visible,
    images: (input.images ?? []).map((s) => str(s, 500)).filter(isMediaUrl),
    videos: (input.videos ?? []).map((s) => str(s, 500)).filter(isMediaUrl),
    sizeGroups: cleanGroups(input.sizeGroups, isSet),
    stock: input.stock ?? {},
    includes: input.includes ?? [],
  };
}

/** Producto de la base → formulario (para duplicar e importar). */
function toInput(p: DbProduct): ProductInput {
  return {
    id: p.id,
    name: p.name,
    variant: p.variant,
    category: p.category,
    addedAt: p.addedAt,
    description: p.description,
    details: p.details ?? [],
    price: p.price,
    compareAt: p.compareAt ?? null,
    cost: p.cost ?? null,
    installments: p.installments ?? null,
    promoId: p.promoId ?? null,
    sku: p.sku ?? '',
    visible: p.visible,
    images: p.images,
    videos: p.videos ?? [],
    sizeGroups: p.sizeGroups.map((g) => ({ label: g.label, sizes: [...g.sizes] })),
    stock: { ...p.stock },
    includes: p.includes ?? [],
  };
}

export async function saveProduct(input: ProductInput) {
  return run(async (sb) => {
    const r = must(await sb.rpc('admin_save_product', { p: productPayload(input) })) as { id: string; slug: string };
    return { id: r.id, slug: r.slug };
  });
}

export async function deleteProduct(id: string) {
  return run(async (sb) => {
    must(await sb.rpc('admin_delete_product', { p_product_id: id }));
    return {};
  });
}

export async function duplicateProduct(id: string) {
  return run(async (sb) => {
    const db = await readDb();
    const src = db.products.find((p) => p.id === id);
    if (!src) throw new Error('El producto no existe (¿lo borraron?)');
    const copy = toInput(src);
    const isSet = copy.includes.length > 0;
    const r = must(
      await sb.rpc('admin_save_product', {
        p: {
          ...productPayload({
            ...copy,
            id: undefined,
            variant: `${src.variant} (copia)`,
            addedAt: new Date().toISOString(),
            images: [],
            videos: [],
            visible: false,
            // la copia de una prenda arranca sin stock; un conjunto comparte el de sus prendas
            stock: isSet ? {} : Object.fromEntries(Object.keys(src.stock).map((k) => [k, 0])),
          }),
          slugBase: slugify(`${src.name} ${src.variant} copia`),
        },
      }),
    ) as { id: string };
    return { id: r.id };
  });
}

export async function updateStock(id: string, stock: StockMap) {
  return run(async (sb) => {
    must(await sb.rpc('admin_update_stock', { p_product_id: id, p_stock: stock }));
    return {};
  });
}

export async function setProductVisible(id: string, visible: boolean) {
  return run(async (sb) => {
    if (visible) {
      const { data } = await sb.from('products').select('price').eq('id', id).single();
      if (data && Number(data.price) <= 0) throw new Error('Esta prenda no tiene precio: cargáselo antes de mostrarla');
    }
    must(await sb.from('products').update({ active: visible }).eq('id', id));
    return {};
  });
}

export async function setProductImages(id: string, urls: string[], mode: 'replace' | 'append') {
  return run(async (sb) => {
    must(await sb.rpc('admin_set_product_images', { p_product_id: id, p_urls: urls.filter(isMediaUrl), p_mode: mode }));
    return {};
  });
}

// ── importar stock ──────────────────────────────────────────

export async function applyImport(lines: ImportLine[], opts: ImportOptions) {
  return run(async (sb) => {
    const db = await readDb();
    const plan = planImport(lines, db.products, db.categories, db.promos, opts);
    const list: ReturnType<typeof productPayload>[] = [];
    let updated = 0;
    let created = 0;
    const toComplete: string[] = [];

    // talles que aparecen en la planilla, por categoría (para que la categoría los tenga en su lista)
    const sizesByCat = new Map<string, string[]>();
    const noteSizes = (catId: string, sizes: string[]) => {
      const cur = sizesByCat.get(catId) ?? [];
      for (const s of sizes.map((x) => x.toUpperCase())) if (isRealSize(s) && !cur.includes(s)) cur.push(s);
      sizesByCat.set(catId, cur);
    };
    for (const item of plan) {
      if (item.status === 'create' && item.categoryId) noteSizes(item.categoryId, item.changes.map((c) => c.size));
      if (item.status === 'update' && item.productId) {
        const src = db.products.find((p) => p.id === item.productId);
        if (src) noteSizes(src.category, item.changes.filter((c) => c.added).map((c) => c.key.split('|')[1]));
      }
    }

    // 1) categorías nuevas: se crean antes que los productos que las usan
    const newCats = new Map<string, string>();
    for (const item of plan) if (item.status === 'create' && item.newCategory && item.categoryId) newCats.set(item.categoryId, item.newCategory);
    if (newCats.size) {
      const { data: last } = await sb.from('categories').select('position').order('position', { ascending: false }).limit(1).maybeSingle();
      let position = last?.position ?? 0;
      for (const [slug, name] of Array.from(newCats.entries())) {
        position++;
        const { error } = await sb
          .from('categories')
          .insert({ slug, name: str(name, 40), default_sizes: sortSizes(sizesByCat.get(slug) ?? []), position });
        // si justo existe (23505) se usa la que ya está
        if (error && error.code !== '23505') throw new Error(`No se pudo crear la categoría "${name}": ${error.message}`);
      }
    }

    // 2) categorías que ya existían: se les suman los talles nuevos que trae la planilla
    for (const cat of db.categories) {
      const extra = (sizesByCat.get(cat.id) ?? []).filter((s) => !cat.sizes.map((x) => x.toUpperCase()).includes(s));
      if (!extra.length) continue;
      must(await sb.from('categories').update({ default_sizes: sortSizes([...cat.sizes, ...extra]) }).eq('slug', cat.id).select('id'));
    }

    for (const item of plan) {
      if (item.status === 'update' && item.productId) {
        const src = db.products.find((p) => p.id === item.productId);
        if (!src) continue;
        const p = toInput(src);
        for (const c of item.changes) {
          if (c.added) {
            const [group, size] = c.key.split('|');
            const g = p.sizeGroups.find((x) => x.label === group);
            if (g && !g.sizes.includes(size)) g.sizes.push(size);
          }
          p.stock[c.key] = c.after;
        }
        if (item.price) p.price = item.price.after;
        if (item.combo) p.promoId = item.combo.id;
        if (item.line.compareAt) p.compareAt = item.line.compareAt;
        if (item.line.cost) p.cost = item.line.cost;
        if (item.line.sku) p.sku = item.line.sku;
        if (item.line.description) p.description = item.line.description;
        if (item.line.details) p.details = item.line.details;
        list.push(productPayload(p));
        updated++;
      }
      if (item.status === 'create' && item.categoryId) {
        const cat = db.categories.find((c) => c.id === item.categoryId) ?? { id: item.categoryId, label: item.newCategory ?? item.categoryId, visible: true, sizes: [] as string[] };
        const lineSizes = item.changes.map((c) => c.size.toUpperCase());
        const sizes = [
          ...cat.sizes.filter((s) => lineSizes.includes(s.toUpperCase()) || lineSizes.length === 0),
          ...lineSizes.filter((s) => !cat.sizes.map((x) => x.toUpperCase()).includes(s)),
        ];
        const stock: StockMap = {};
        for (const s of sizes) stock[stockKey('Talle', s)] = item.changes.find((c) => c.size.toUpperCase() === s.toUpperCase())?.after ?? 0;
        list.push(
          productPayload({
            name: item.line.name,
            variant: item.line.variant,
            category: cat.id,
            addedAt: '',
            description: item.line.description ?? '',
            details: item.line.details ?? [],
            price: item.line.price ?? 0,
            compareAt: item.line.compareAt ?? null,
            cost: item.line.cost ?? null,
            installments: db.settings.maxInstallments > 1 ? db.settings.maxInstallments : null,
            sku: item.line.sku ?? '',
            promoId: item.combo?.id ?? null,
            // sin precio: oculta hasta que se le cargue (la base no deja mostrar una prenda a $0)
            visible: !item.noPrice,
            images: [],
            videos: [],
            sizeGroups: [{ label: 'Talle', sizes }],
            stock,
            includes: [],
          }),
        );
        created++;
        if (item.noPrice) toComplete.push(item.label);
      }
    }
    // todo junto: si un producto falla, no se guarda ninguno
    if (list.length) must(await sb.rpc('admin_save_products', { p_list: list }));
    // ids de las prendas nuevas sin precio, para que el panel lleve directo a completarlas
    let pending: { id: string; label: string }[] = [];
    if (toComplete.length) {
      const after = await readDb();
      pending = after.products
        .filter((p) => !p.visible && p.price <= 0)
        .map((p) => ({ id: p.id, label: p.variant ? `${p.name} - ${p.variant}` : p.name }))
        .filter((p) => toComplete.includes(p.label));
    }
    // prenda de cada fila (para subirle las fotos que venían en el Excel)
    const ids: Record<number, string> = {};
    const fresh = created ? await readDb() : db;
    for (const item of plan) {
      if (item.productId) ids[item.line.row] = item.productId;
      else if (item.status === 'create') {
        const key = normName(`${item.line.name} ${item.line.variant}`);
        const match = fresh.products
          .filter((p) => normName(`${p.name} ${p.variant}`) === key)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        if (match) ids[item.line.row] = match.id;
      }
    }
    return { updated, created, pending, ids };
  });
}

// ── secciones / categorías ──────────────────────────────────

export async function setCategoryVisible(id: string, visible: boolean) {
  return run(async (sb) => {
    const r = must(await sb.from('categories').update({ active: visible }).eq('slug', id).select('id'));
    if (!r?.length) throw new Error('La categoría no existe');
    return {};
  });
}

export async function saveCategory(input: { id?: string; label: string; sizes: string[] }) {
  return run(async (sb) => {
    const label = str(input.label, 40);
    if (!label) throw new Error('Falta el nombre de la categoría');
    const sizes = Array.from(new Set((input.sizes ?? []).map((s) => str(s, 12).toUpperCase()).filter(Boolean)));
    if (input.id) {
      const r = must(await sb.from('categories').update({ name: label, default_sizes: sizes }).eq('slug', input.id).select('id'));
      if (!r?.length) throw new Error('La categoría no existe');
      return {};
    }
    const slug = slugify(label);
    if (!slug) throw new Error('Nombre inválido');
    const { data: last } = await sb.from('categories').select('position').order('position', { ascending: false }).limit(1).maybeSingle();
    const { error } = await sb.from('categories').insert({ slug, name: label, default_sizes: sizes, position: (last?.position ?? 0) + 1 });
    if (error) throw new Error(error.code === '23505' ? 'Ya existe una categoría con ese nombre' : error.message);
    return {};
  });
}

export async function moveCategory(id: string, dir: -1 | 1) {
  return run(async (sb) => {
    must(await sb.rpc('admin_move_category', { p_slug: id, p_dir: dir }));
    return {};
  });
}

export async function deleteCategory(id: string) {
  return run(async (sb) => {
    const { data: cat } = await sb.from('categories').select('id').eq('slug', id).maybeSingle();
    if (!cat) throw new Error('La categoría no existe');
    const { count } = await sb.from('products').select('id', { count: 'exact', head: true }).eq('category_id', cat.id);
    if (count) throw new Error(`Tiene ${count} producto${count === 1 ? '' : 's'}: movelos a otra categoría antes de borrarla`);
    must(await sb.from('categories').delete().eq('id', cat.id));
    return {};
  });
}

/** Recargo sobre el precio promocional, entre 0 y 200% (0.36 = 36%). */
const surcharge = (v: unknown) => Math.round(Math.min(2, Math.max(0, Number(v) || 0)) * 1000) / 1000;

export async function savePromos(promos: PromoDef[]) {
  return run(async (sb) => {
    const { data: current } = await sb.from('promos').select('slug, title, total');
    for (const input of promos) {
      const p = current?.find((x) => x.slug === input.id);
      if (!p) continue;
      must(
        await sb
          .from('promos')
          .update({
            title: str(input.title, 40) || p.title,
            kicker: str(input.kicker, 80),
            qty: Math.max(2, Math.floor(Number(input.qty)) || 2),
            total: money(input.total) || Number(p.total),
            active: !!input.visible,
            fixed_price: !!input.fixedPrice,
            credit_surcharge: surcharge(input.creditSurcharge),
            debit_surcharge: surcharge(input.debitSurcharge),
          })
          .eq('slug', input.id),
      );
    }
    return {};
  }, SUPER);
}

/** Combo mixto (1 Boxy + 1 Bermuda): título, precio, recargos y si está prendido. */
export async function saveMix(input: MixedCombo) {
  return run(async (sb) => {
    const total = money(input.total);
    if (!total) throw new Error('Poné el precio del combo');
    must(
      await sb
        .from('mixed_combo')
        .update({
          title: str(input.title, 40) || 'Boxy + Bermuda',
          total,
          active: !!input.visible,
          credit_surcharge: surcharge(input.creditSurcharge),
          debit_surcharge: surcharge(input.debitSurcharge),
        })
        .eq('id', true),
    );
    return {};
  }, SUPER);
}

/** Portada y fotos de un combo (dueño y superadmin). La primera es la portada. */
export async function savePromoPhotos(id: string, photos: string[], position: string) {
  return run(async (sb) => {
    const urls = (photos ?? []).filter((u) => isMediaUrl(u) && u.length <= 500);
    if (!urls.length) throw new Error('El combo necesita al menos una foto');
    const res = await sb.rpc('admin_save_promo_photos', { p_slug: str(id, 80), p_photos: urls, p_position: str(position, 20) });
    if (res.error?.code === 'PGRST202') throw new Error('Falta actualizar la base de datos para poder guardar las fotos');
    must(res);
    return {};
  });
}

/** Muestra u oculta todo el Sector 2x1 en la tienda (dueño y superadmin). */
export async function setPromosEnabled(on: boolean) {
  return run(async (sb) => {
    must(await sb.rpc('admin_set_promos_enabled', { p_on: !!on }));
    return {};
  });
}

/** Muestra u oculta el lookbook de la home (solo superadmin). */
export async function setLookbookEnabled(on: boolean) {
  return run(async (sb) => {
    must(await sb.rpc('admin_set_lookbook_enabled', { p_on: !!on }));
    return {};
  }, SUPER);
}

// ── destacados de la home ───────────────────────────────────

export type HighlightsInput = {
  videoDrop: boolean;
  videoDropId: string;
  featuredSet: boolean;
  featuredSetId: string;
  content: HomeContent;
};

/** Drop en video + conjunto de la semana: qué producto, textos y foto (dueño y superadmin). */
export async function saveHighlights(input: HighlightsInput) {
  return run(async (sb) => {
    const d = input.content?.drop ?? {};
    const s = input.content?.set ?? {};
    const image = str(s.image, 500);
    if (image && !isMediaUrl(image)) throw new Error('La foto del conjunto no es válida: subila desde acá');
    const media = (d.media ?? []).filter((m) => (m.type === 'image' || m.type === 'video') && isMediaUrl(m.url)).map((m) => ({ type: m.type, url: m.url }));
    if (media.length > HOME_MEDIA_MAX) throw new Error(`El drop lleva como máximo ${HOME_MEDIA_MAX} fotos o videos`);
    must(
      await sb.rpc('admin_save_home_highlights', {
        p: {
          videoDrop: !!input.videoDrop,
          videoDropId: str(input.videoDropId, 40) || null,
          featuredSet: !!input.featuredSet,
          featuredSetId: str(input.featuredSetId, 40) || null,
          drop: { kicker: str(d.kicker, 60), eyebrow: str(d.eyebrow, 60), title: str(d.title, 60), description: str(d.description, 600), media },
          set: { kicker: str(s.kicker, 60), title: str(s.title, 60), description: str(s.description, 600), image, cta: str(s.cta, 40) },
        },
      }),
    );
    return {};
  });
}

/** Reloj "Drop en proceso" de la home (dueño y superadmin). */
export async function saveDropClock(input: DropClockConfig) {
  return run(async (sb) => {
    const p: DropClockConfig = {
      enabled: !!input.enabled,
      title: str(input.title),
      doneTitle: str(input.doneTitle),
      note: str(input.note),
      endsAt: str(input.endsAt, 40),
      photos: (input.photos ?? []).filter((u) => isMediaUrl(u) && u.length <= 500),
    };
    const error = validateDropClock(p);
    if (error) throw new Error(error);
    const res = await sb.rpc('admin_save_drop_clock', { p });
    if (res.error?.code === 'PGRST202') throw new Error('Falta actualizar la base de datos para poder guardar el reloj');
    must(res);
    return {};
  });
}

// ── configuración ───────────────────────────────────────────

export async function saveSettings(input: Settings) {
  return run(async (sb) => {
    const pct = Number(input.transferDiscount);
    if (!(pct >= 0 && pct < 0.9)) throw new Error('El descuento por transferencia tiene que estar entre 0% y 90%');
    const wa = str(input.whatsappNumber, 20).replace(/\D/g, '');
    if (wa.length < 10) throw new Error('El número de WhatsApp tiene que ir con código de país, sin + ni espacios (ej: 5493425903077)');
    const methods = (input.shippingMethods ?? [])
      .map((m) => {
        const zones = !m.pickup && Array.isArray(m.zones) ? Array.from({ length: 5 }, (_, i) => (m.zones?.[i] === null || m.zones?.[i] === undefined || Number.isNaN(Number(m.zones?.[i])) ? null : money(Number(m.zones[i])))) : null;
        const priced = zones?.filter((z): z is number => z !== null) ?? [];
        return {
          id: str(m.id, 30) || slugify(m.label) || Math.random().toString(36).slice(2, 6),
          label: str(m.label, 60),
          // referencia para pedidos manuales: la zona más cara a la que llega
          price: zones ? (priced.length ? Math.max(...priced) : 0) : money(m.price),
          ...(m.pickup ? { pickup: true } : {}),
          ...(zones ? { zones } : {}),
        };
      })
      .filter((m) => m.label);
    must(
      await sb
        .from('store_settings')
        .update({
          transfer_discount: Math.round(pct * 1000) / 1000,
          free_shipping_from: money(input.freeShippingFrom),
          max_installments: Math.max(1, Math.min(24, Math.floor(Number(input.maxInstallments)) || 1)),
          new_days: Math.max(0, Math.min(365, Math.floor(Number(input.newDays)) || 0)),
          low_stock_threshold: Math.max(0, Math.min(100, Math.floor(Number(input.lowStockThreshold)) || 0)),
          whatsapp_number: wa,
          whatsapp_display: str(input.whatsappDisplay, 40) || `+${wa}`,
          instagram_url: str(input.instagramUrl, 200),
          instagram_handle: str(input.instagramHandle, 60),
          announcements: (input.announcements ?? []).map((a) => str(a, 120)).filter(Boolean).slice(0, 20),
          shipping_methods: methods,
          transfer_info: str(input.transferInfo, 600),
          owner_name: str(input.ownerName, 60) || 'Narel',
        })
        .eq('id', true),
    );
    return {};
  }, SUPER);
}

// ── pedidos ─────────────────────────────────────────────────

export type OrderInput = {
  origin: OrderOrigin;
  status?: OrderStatus;
  paymentMethod: PaymentMethodId;
  /** Solo cuenta para un pedido nuevo: los que ya existen conservan las suyas. */
  rules: Order['priceRules'];
  customer: Order['customer'];
  shipping: { methodId: string; address: string; city: string; province: string; zip: string; cost: number; tracking: string };
  items: ItemInput[];
  /** null = automático según el medio de pago */
  discountPct: number | null;
  extraDiscount: number;
  note: string;
  internalNote: string;
};

export async function createOrder(input: OrderInput) {
  return run(async (sb) => {
    const r = must(await sb.rpc('admin_save_order', { p_id: null as unknown as string, p: input as never })) as { id: string; code: string };
    return { id: r.id, code: r.code };
  });
}

export async function updateOrder(id: string, input: OrderInput) {
  return run(async (sb) => {
    must(await sb.rpc('admin_save_order', { p_id: id, p: input as never }));
    return {};
  });
}

export async function setOrderStatus(id: string, status: OrderStatus, tracking?: string) {
  return run(async (sb) => {
    if (!(status in ORDER_STATUS_LABEL)) throw new Error('Estado inválido');
    must(await sb.rpc('admin_set_order_status', { p_id: id, p_status: status, ...(tracking != null ? { p_tracking: tracking } : {}) }));
    return {};
  });
}

export async function setOrderPayment(id: string, paymentMethod: PaymentMethodId) {
  return run(async (sb) => {
    must(await sb.rpc('admin_set_order_payment', { p_id: id, p_method: paymentMethod }));
    return {};
  });
}

export async function saveOrderNote(id: string, note: string) {
  return run(async (sb) => {
    must(await sb.from('orders').update({ internal_note: str(note, 2000) }).eq('id', id));
    return {};
  });
}

export async function deleteOrder(id: string) {
  return run(async (sb) => {
    const r = must(await sb.from('orders').delete().eq('id', id).select('id'));
    if (!r?.length) throw new Error('Solo se pueden borrar pedidos cancelados');
    return {};
  });
}

// ── arrepentimientos ───────────────────────────────────────

export async function setReturnStatus(id: string, status: ReturnStatus) {
  return run(async (sb) => {
    if (!(status in RETURN_STATUS_LABEL)) throw new Error('Estado inválido');
    must(await sb.rpc('admin_set_return_status', { p_id: id, p_status: status }));
    return {};
  }, SUPER);
}

export async function saveReturnNote(id: string, note: string) {
  return run(async (sb) => {
    must(await sb.from('return_requests').update({ internal_note: str(note, 2000) }).eq('id', id));
    return {};
  }, SUPER);
}

// ── book del estudio y la barbería ──────────────────────────

/** Agrega fotos (ya subidas al bucket) al final del book de esa sección. */
export async function addStudioPhotos(section: PhotoSection, urls: string[]) {
  return run(async (sb) => {
    if (!isPhotoSection(section)) throw new Error('Sección inválida');
    const valid = urls.filter(isMediaUrl).slice(0, 200);
    if (valid.length === 0) throw new Error('No llegaron fotos');
    const { data: last } = await sb.from('studio_photos').select('position').eq('section', section).order('position', { ascending: false }).limit(1).maybeSingle();
    const start = (last?.position ?? -1) + 1;
    must(await sb.from('studio_photos').insert(valid.map((url, i) => ({ section, url, position: start + i }))));
    return {};
  }, SUPER);
}

/** Borra la foto del book (y el archivo del bucket si se había subido desde el panel). */
export async function deleteStudioPhoto(id: string) {
  return run(async (sb) => {
    const { data: photo } = await sb.from('studio_photos').select('url').eq('id', id).maybeSingle();
    if (!photo) throw new Error('La foto ya no existe');
    must(await sb.from('studio_photos').delete().eq('id', id));
    const prefix = `${STORAGE_PREFIX}products/`;
    if (photo.url.startsWith(prefix)) await sb.storage.from('products').remove([photo.url.slice(prefix.length)]);
    return {};
  }, SUPER);
}

/** Guarda el orden de las fotos de una sección (lista de ids, la primera es la que se ve primero). */
export async function reorderStudioPhotos(section: PhotoSection, ids: string[]) {
  return run(async (sb) => {
    if (!isPhotoSection(section)) throw new Error('Sección inválida');
    for (let i = 0; i < ids.length; i++) must(await sb.from('studio_photos').update({ position: i }).eq('id', ids[i]).eq('section', section));
    return {};
  }, SUPER);
}

export async function saveStudioPhotoAlt(id: string, alt: string) {
  return run(async (sb) => {
    must(await sb.from('studio_photos').update({ alt: str(alt, 200) }).eq('id', id));
    return {};
  }, SUPER);
}
