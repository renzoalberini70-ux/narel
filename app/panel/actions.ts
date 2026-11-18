'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { mutateDb, newId, randomCode } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/session';
import { SESSION_COOKIE, SESSION_DAYS, checkPassword, sessionToken } from '@/lib/admin/auth';
import { rateLimit } from '@/lib/rate-limit';
import { buildItems, changeStatus, log, moveStock, nowIso, recalc, type ItemInput } from '@/lib/admin/orders';
import { planImport, type ImportLine, type ImportOptions } from '@/lib/admin/importer';
import {
  DISCOUNTED_PAYMENTS,
  ORDER_STATUS_LABEL,
  RETURN_STATUS_LABEL,
  slugify,
  stockKey,
  type CategoryDef,
  type Db,
  type DbProduct,
  type HomeConfig,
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

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Corre una acción del panel: verifica sesión, captura errores y refresca tienda + panel. */
async function run<T extends object>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  await requireAdmin();
  try {
    const r = await fn();
    revalidatePath('/', 'layout');
    return { ok: true, ...r };
  } catch (e) {
    return { ok: false, error: (e as Error).message || 'Algo salió mal' };
  }
}

const str = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max);
const money = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const findProduct = (db: Db, id: string) => {
  const p = db.products.find((x) => x.id === id);
  if (!p) throw new Error('El producto no existe (¿lo borraron?)');
  return p;
};
const findOrder = (db: Db, id: string) => {
  const o = db.orders.find((x) => x.id === id);
  if (!o) throw new Error('El pedido no existe');
  return o;
};

// ── sesión ──────────────────────────────────────────────────

export async function login(_prev: { error: string }, form: FormData): Promise<{ error: string }> {
  if (!rateLimit('login', 8, 10 * 60 * 1000)) return { error: 'Demasiados intentos. Esperá unos minutos.' };
  const ok = await checkPassword(String(form.get('password') ?? ''));
  if (!ok) return { error: 'Contraseña incorrecta' };
  const token = await sessionToken();
  if (!token) return { error: 'Falta configurar ADMIN_PASSWORD en el servidor' };
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
  const next = String(form.get('next') ?? '');
  redirect(next.startsWith('/panel') ? next : '/panel');
}

export async function logout() {
  cookies().delete(SESSION_COOKIE);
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

function uniqueSlug(db: Db, base: string, selfId?: string) {
  const root = slugify(base) || 'producto';
  let slug = root;
  let n = 2;
  while (db.products.some((p) => p.slug === slug && p.id !== selfId)) slug = `${root}-${n++}`;
  return slug;
}

function cleanGroups(groups: SizeGroupDef[]): SizeGroupDef[] {
  const out = (groups ?? [])
    .map((g) => ({
      label: str(g.label, 30) || 'Talle',
      sizes: Array.from(new Set((g.sizes ?? []).map((s) => str(s, 12).toUpperCase()).filter(Boolean))),
    }))
    .filter((g) => g.sizes.length > 0);
  if (out.length === 0) throw new Error('Cargá al menos un talle');
  if (new Set(out.map((g) => g.label)).size !== out.length) throw new Error('Hay dos grupos de talles con el mismo nombre');
  return out;
}

export async function saveProduct(input: ProductInput) {
  return run(async () => {
    const name = str(input.name, 120);
    if (!name) throw new Error('Falta el nombre');
    const price = money(input.price);
    if (!price) throw new Error('Falta el precio');
    const sizeGroups = cleanGroups(input.sizeGroups);
    const stock: StockMap = {};
    for (const g of sizeGroups) for (const s of g.sizes) {
      const k = stockKey(g.label, s);
      stock[k] = Math.max(0, Math.floor(Number(input.stock?.[k] ?? 0)) || 0);
    }
    const compareAt = input.compareAt ? money(input.compareAt) : 0;
    const installments = input.installments ? Math.min(24, Math.max(0, Math.floor(Number(input.installments)))) : 0;

    return mutateDb((db) => {
      if (!db.categories.some((c) => c.id === input.category)) throw new Error('Elegí una categoría');
      const now = nowIso();
      const existing = input.id ? findProduct(db, input.id) : undefined;
      const variant = str(input.variant, 120);
      const data: DbProduct = {
        id: existing?.id ?? `p-${randomCode(6).toLowerCase()}`,
        slug: existing && existing.name === name && existing.variant === variant ? existing.slug : uniqueSlug(db, `${name} ${variant}`, existing?.id),
        name,
        variant,
        description: str(input.description, 3000),
        details: (input.details ?? []).map((d) => str(d, 200)).filter(Boolean),
        category: input.category,
        price,
        ...(compareAt > price ? { compareAt } : {}),
        ...(installments > 1 ? { installments } : {}),
        ...(input.cost ? { cost: money(input.cost) } : {}),
        ...(input.promoId && db.promos.some((p) => p.id === input.promoId) ? { promoId: input.promoId } : {}),
        ...(str(input.sku, 60) ? { sku: str(input.sku, 60) } : {}),
        images: (input.images ?? []).map((s) => str(s, 300)).filter((s) => s.startsWith('/')),
        ...(input.videos?.length ? { videos: input.videos.map((s) => str(s, 300)).filter((s) => s.startsWith('/')) } : {}),
        ...(existing?.model3d ? { model3d: existing.model3d } : {}),
        sizeGroups,
        stock,
        ...(input.includes?.length ? { includes: input.includes.filter((id) => db.products.some((p) => p.id === id)) } : {}),
        addedAt: input.addedAt ? new Date(`${input.addedAt.slice(0, 10)}T12:00:00-03:00`).toISOString() : existing?.addedAt ?? now,
        visible: !!input.visible,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      if (existing) Object.keys(existing).forEach((k) => delete (existing as Record<string, unknown>)[k]);
      if (existing) Object.assign(existing, data);
      else db.products.unshift(data);
      return { id: data.id, slug: data.slug };
    });
  });
}

export async function deleteProduct(id: string) {
  return run(async () =>
    mutateDb((db) => {
      findProduct(db, id);
      db.products = db.products.filter((p) => p.id !== id);
      db.products.forEach((p) => p.includes && (p.includes = p.includes.filter((x) => x !== id)));
      return {};
    }),
  );
}

export async function duplicateProduct(id: string) {
  return run(async () =>
    mutateDb((db) => {
      const src = findProduct(db, id);
      const now = nowIso();
      const copy: DbProduct = {
        ...structuredClone(src),
        id: `p-${randomCode(6).toLowerCase()}`,
        variant: `${src.variant} (copia)`,
        slug: uniqueSlug(db, `${src.name} ${src.variant} copia`),
        images: [],
        videos: undefined,
        stock: Object.fromEntries(Object.keys(src.stock).map((k) => [k, 0])),
        visible: false,
        addedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      db.products.splice(db.products.indexOf(src) + 1, 0, copy);
      return { id: copy.id };
    }),
  );
}

export async function updateStock(id: string, stock: StockMap) {
  return run(async () =>
    mutateDb((db) => {
      const p = findProduct(db, id);
      for (const g of p.sizeGroups) for (const s of g.sizes) {
        const k = stockKey(g.label, s);
        if (k in stock) p.stock[k] = Math.max(0, Math.floor(Number(stock[k])) || 0);
      }
      p.updatedAt = nowIso();
      return {};
    }),
  );
}

export async function setProductVisible(id: string, visible: boolean) {
  return run(async () =>
    mutateDb((db) => {
      const p = findProduct(db, id);
      p.visible = visible;
      p.updatedAt = nowIso();
      return {};
    }),
  );
}

export async function setProductImages(id: string, urls: string[], mode: 'replace' | 'append') {
  return run(async () =>
    mutateDb((db) => {
      const p = findProduct(db, id);
      const clean = urls.filter((u) => typeof u === 'string' && u.startsWith('/media/'));
      p.images = mode === 'replace' ? clean : [...p.images, ...clean];
      p.updatedAt = nowIso();
      return {};
    }),
  );
}

// ── importar stock ──────────────────────────────────────────

export async function applyImport(lines: ImportLine[], opts: ImportOptions) {
  return run(async () =>
    mutateDb((db) => {
      const plan = planImport(lines, db.products, db.categories, opts);
      let updated = 0;
      let created = 0;
      const now = nowIso();
      for (const item of plan) {
        if (item.status === 'update' && item.productId) {
          const p = findProduct(db, item.productId);
          for (const c of item.changes) {
            if (c.added) {
              const [group, size] = c.key.split('|');
              const g = p.sizeGroups.find((x) => x.label === group);
              if (g && !g.sizes.includes(size)) g.sizes.push(size);
            }
            p.stock[c.key] = c.after;
          }
          if (item.price) p.price = item.price.after;
          if (item.line.compareAt) p.compareAt = item.line.compareAt;
          if (item.line.cost) p.cost = item.line.cost;
          if (item.line.sku) p.sku = item.line.sku;
          p.updatedAt = now;
          updated++;
        }
        if (item.status === 'create' && item.categoryId) {
          const cat = db.categories.find((c) => c.id === item.categoryId)!;
          const lineSizes = item.changes.map((c) => c.size.toUpperCase());
          const sizes = [...cat.sizes.filter((s) => lineSizes.includes(s.toUpperCase()) || lineSizes.length === 0), ...lineSizes.filter((s) => !cat.sizes.map((x) => x.toUpperCase()).includes(s))];
          const stock: StockMap = {};
          for (const s of sizes) stock[stockKey('Talle', s)] = item.changes.find((c) => c.size.toUpperCase() === s.toUpperCase())?.after ?? 0;
          db.products.unshift({
            id: `p-${randomCode(6).toLowerCase()}`,
            slug: uniqueSlug(db, `${item.line.name} ${item.line.variant}`),
            name: item.line.name,
            variant: item.line.variant,
            description: '',
            category: cat.id,
            price: item.line.price ?? 0,
            ...(item.line.compareAt ? { compareAt: item.line.compareAt } : {}),
            ...(item.line.cost ? { cost: item.line.cost } : {}),
            ...(item.line.sku ? { sku: item.line.sku } : {}),
            images: [],
            sizeGroups: [{ label: 'Talle', sizes }],
            stock,
            addedAt: now,
            visible: true,
            createdAt: now,
            updatedAt: now,
          });
          created++;
        }
      }
      return { updated, created };
    }),
  );
}

// ── secciones / categorías ──────────────────────────────────

export async function setCategoryVisible(id: string, visible: boolean) {
  return run(async () =>
    mutateDb((db) => {
      const c = db.categories.find((x) => x.id === id);
      if (!c) throw new Error('La categoría no existe');
      c.visible = visible;
      return {};
    }),
  );
}

export async function saveCategory(input: { id?: string; label: string; sizes: string[] }) {
  return run(async () =>
    mutateDb((db) => {
      const label = str(input.label, 40);
      if (!label) throw new Error('Falta el nombre de la categoría');
      const sizes = Array.from(new Set((input.sizes ?? []).map((s) => str(s, 12).toUpperCase()).filter(Boolean)));
      if (input.id) {
        const c = db.categories.find((x) => x.id === input.id);
        if (!c) throw new Error('La categoría no existe');
        c.label = label;
        c.sizes = sizes;
        return {};
      }
      const id = slugify(label);
      if (!id) throw new Error('Nombre inválido');
      if (db.categories.some((c) => c.id === id)) throw new Error('Ya existe una categoría con ese nombre');
      const cat: CategoryDef = { id, label, visible: true, sizes };
      db.categories.push(cat);
      return {};
    }),
  );
}

export async function moveCategory(id: string, dir: -1 | 1) {
  return run(async () =>
    mutateDb((db) => {
      const i = db.categories.findIndex((c) => c.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= db.categories.length) return {};
      [db.categories[i], db.categories[j]] = [db.categories[j], db.categories[i]];
      return {};
    }),
  );
}

export async function deleteCategory(id: string) {
  return run(async () =>
    mutateDb((db) => {
      const n = db.products.filter((p) => p.category === id).length;
      if (n > 0) throw new Error(`Tiene ${n} producto${n === 1 ? '' : 's'}: movelos a otra categoría antes de borrarla`);
      db.categories = db.categories.filter((c) => c.id !== id);
      return {};
    }),
  );
}

export async function saveHome(home: HomeConfig) {
  return run(async () =>
    mutateDb((db) => {
      const bool = (v: unknown) => !!v;
      db.home = {
        banner: bool(home.banner),
        promos: bool(home.promos),
        videoDrop: bool(home.videoDrop),
        featuredSet: bool(home.featuredSet),
        catalog: bool(home.catalog),
        lookbook: bool(home.lookbook),
        instagram: bool(home.instagram),
        videoDropId: str(home.videoDropId, 60),
        featuredSetId: str(home.featuredSetId, 60),
      };
      return {};
    }),
  );
}

export async function savePromos(promos: PromoDef[]) {
  return run(async () =>
    mutateDb((db) => {
      for (const input of promos) {
        const p = db.promos.find((x) => x.id === input.id);
        if (!p) continue;
        p.title = str(input.title, 40) || p.title;
        p.kicker = str(input.kicker, 80);
        p.qty = Math.max(1, Math.floor(Number(input.qty)) || 2);
        p.total = money(input.total) || p.total;
        p.visible = !!input.visible;
      }
      return {};
    }),
  );
}

// ── configuración ───────────────────────────────────────────

export async function saveSettings(input: Settings) {
  return run(async () =>
    mutateDb((db) => {
      const pct = Number(input.transferDiscount);
      if (!(pct >= 0 && pct < 0.9)) throw new Error('El descuento por transferencia tiene que estar entre 0% y 90%');
      const wa = str(input.whatsappNumber, 20).replace(/\D/g, '');
      if (wa.length < 10) throw new Error('El número de WhatsApp tiene que ir con código de país, sin + ni espacios (ej: 5493425903077)');
      const methods = (input.shippingMethods ?? [])
        .map((m) => ({ id: str(m.id, 30) || slugify(m.label) || randomCode(4), label: str(m.label, 40), price: money(m.price), ...(m.pickup ? { pickup: true } : {}) }))
        .filter((m) => m.label);
      db.settings = {
        transferDiscount: Math.round(pct * 1000) / 1000,
        freeShippingFrom: money(input.freeShippingFrom),
        maxInstallments: Math.max(1, Math.min(24, Math.floor(Number(input.maxInstallments)) || 1)),
        newDays: Math.max(0, Math.min(365, Math.floor(Number(input.newDays)) || 0)),
        lowStockThreshold: Math.max(0, Math.min(100, Math.floor(Number(input.lowStockThreshold)) || 0)),
        whatsappNumber: wa,
        whatsappDisplay: str(input.whatsappDisplay, 40) || `+${wa}`,
        instagramUrl: str(input.instagramUrl, 200),
        instagramHandle: str(input.instagramHandle, 60),
        announcements: (input.announcements ?? []).map((a) => str(a, 120)).filter(Boolean).slice(0, 20),
        shippingMethods: methods,
        transferInfo: str(input.transferInfo, 600),
        ownerName: str(input.ownerName, 60) || 'Narel',
      };
      return {};
    }),
  );
}

// ── pedidos ─────────────────────────────────────────────────

export type OrderInput = {
  origin: OrderOrigin;
  status?: OrderStatus;
  paymentMethod: PaymentMethodId;
  customer: Order['customer'];
  shipping: { methodId: string; address: string; city: string; province: string; zip: string; cost: number; tracking: string };
  items: ItemInput[];
  /** null = automático según el medio de pago */
  discountPct: number | null;
  extraDiscount: number;
  note: string;
  internalNote: string;
};

function applyOrderInput(db: Db, o: Order, input: OrderInput) {
  const method = db.settings.shippingMethods.find((m) => m.id === input.shipping?.methodId);
  o.origin = (['web', 'whatsapp', 'instagram', 'local'] as const).includes(input.origin) ? input.origin : 'whatsapp';
  o.paymentMethod = (['a_definir', 'transferencia', 'efectivo', 'mercadopago', 'tarjeta'] as const).includes(input.paymentMethod) ? input.paymentMethod : 'a_definir';
  o.customer = {
    name: str(input.customer?.name, 120),
    phone: str(input.customer?.phone, 40),
    email: str(input.customer?.email, 160),
    dni: str(input.customer?.dni, 20),
  };
  o.shipping = {
    methodId: method?.id ?? '',
    methodLabel: method?.label ?? '',
    pickup: !!method?.pickup,
    address: str(input.shipping?.address, 200),
    city: str(input.shipping?.city, 80),
    province: str(input.shipping?.province, 80),
    zip: str(input.shipping?.zip, 12),
    cost: method?.pickup ? 0 : money(input.shipping?.cost),
    tracking: str(input.shipping?.tracking, 80),
  };
  o.discountPct =
    input.discountPct == null
      ? DISCOUNTED_PAYMENTS.includes(o.paymentMethod) ? db.settings.transferDiscount : 0
      : Math.min(0.9, Math.max(0, Number(input.discountPct) || 0));
  o.extraDiscount = money(input.extraDiscount);
  o.note = str(input.note, 1000);
  o.internalNote = str(input.internalNote, 2000);
  recalc(o);
}

export async function createOrder(input: OrderInput) {
  return run(async () =>
    mutateDb((db) => {
      const now = nowIso();
      let code = randomCode();
      while (db.orders.some((o) => o.code === code)) code = randomCode();
      const o: Order = {
        id: newId(),
        code,
        createdAt: now,
        updatedAt: now,
        origin: 'whatsapp',
        status: 'esperando_pago',
        paymentMethod: 'a_definir',
        customer: { name: '', phone: '', email: '', dni: '' },
        shipping: { methodId: '', methodLabel: '', pickup: false, address: '', city: '', province: '', zip: '', cost: 0, tracking: '' },
        items: buildItems(db, input.items, true),
        discountPct: 0,
        extraDiscount: 0,
        subtotal: 0,
        total: 0,
        note: '',
        internalNote: '',
        stockApplied: false,
        history: [{ at: now, text: 'Pedido cargado desde el panel' }],
      };
      applyOrderInput(db, o, input);
      const status = input.status && input.status in ORDER_STATUS_LABEL ? input.status : 'esperando_pago';
      if (status !== 'esperando_pago') changeStatus(db, o, status);
      db.orders.unshift(o);
      return { id: o.id, code: o.code };
    }),
  );
}

export async function updateOrder(id: string, input: OrderInput) {
  return run(async () =>
    mutateDb((db) => {
      const o = findOrder(db, id);
      const items = buildItems(db, input.items, true);
      const changedItems = JSON.stringify(items.map((i) => [i.productId, i.size, i.qty, i.unitPrice])) !== JSON.stringify(o.items.map((i) => [i.productId, i.size, i.qty, i.unitPrice]));
      if (changedItems && o.stockApplied) moveStock(db, o, 1);
      if (changedItems) o.items = items;
      if (changedItems && o.stockApplied) moveStock(db, o, -1).forEach((w) => log(o, `⚠ ${w}`));
      applyOrderInput(db, o, input);
      o.updatedAt = nowIso();
      log(o, changedItems ? 'Se editaron los datos y las prendas' : 'Se editaron los datos');
      return {};
    }),
  );
}

export async function setOrderStatus(id: string, status: OrderStatus, tracking?: string) {
  return run(async () =>
    mutateDb((db) => {
      const o = findOrder(db, id);
      if (!(status in ORDER_STATUS_LABEL)) throw new Error('Estado inválido');
      if (tracking != null) o.shipping.tracking = str(tracking, 80);
      changeStatus(db, o, status, status === 'despachado' && o.shipping.tracking ? `seguimiento ${o.shipping.tracking}` : undefined);
      return {};
    }),
  );
}

export async function setOrderPayment(id: string, paymentMethod: PaymentMethodId) {
  return run(async () =>
    mutateDb((db) => {
      const o = findOrder(db, id);
      o.paymentMethod = paymentMethod;
      o.discountPct = DISCOUNTED_PAYMENTS.includes(paymentMethod) ? db.settings.transferDiscount : 0;
      recalc(o);
      log(o, `Medio de pago: ${paymentMethod}`);
      return {};
    }),
  );
}

export async function saveOrderNote(id: string, note: string) {
  return run(async () =>
    mutateDb((db) => {
      const o = findOrder(db, id);
      o.internalNote = str(note, 2000);
      o.updatedAt = nowIso();
      return {};
    }),
  );
}

export async function deleteOrder(id: string) {
  return run(async () =>
    mutateDb((db) => {
      const o = findOrder(db, id);
      if (o.status !== 'cancelado') throw new Error('Solo se pueden borrar pedidos cancelados');
      db.orders = db.orders.filter((x) => x.id !== id);
      return {};
    }),
  );
}

// ── arrepentimientos ───────────────────────────────────────

export async function setReturnStatus(id: string, status: ReturnStatus) {
  return run(async () =>
    mutateDb((db) => {
      const r = db.returns.find((x) => x.id === id);
      if (!r) throw new Error('La solicitud no existe');
      if (!(status in RETURN_STATUS_LABEL)) throw new Error('Estado inválido');
      r.history.unshift({ at: nowIso(), text: `${RETURN_STATUS_LABEL[r.status]} → ${RETURN_STATUS_LABEL[status]}` });
      r.status = status;
      return {};
    }),
  );
}

export async function saveReturnNote(id: string, note: string) {
  return run(async () =>
    mutateDb((db) => {
      const r = db.returns.find((x) => x.id === id);
      if (!r) throw new Error('La solicitud no existe');
      r.internalNote = str(note, 2000);
      return {};
    }),
  );
}
