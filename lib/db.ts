// ─────────────────────────────────────────────────────────────
// Base de datos de la tienda: un JSON en /data/db.json.
// SOLO SERVIDOR (usa el disco). Todo el acceso pasa por acá, así que para
// migrar a una base real (Postgres, Supabase, etc.) alcanza con reescribir este archivo.
// ─────────────────────────────────────────────────────────────
import { promises as fs } from 'fs';
import path from 'path';
import { cache } from 'react';
import {
  FEATURED_SET_ID,
  FREE_SHIPPING_FROM,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  MAX_INSTALLMENTS,
  NEW_DAYS,
  SEED_PRODUCTS,
  SEED_PROMOS,
  TRANSFER_DISCOUNT,
  VIDEO_DROP_ID,
  WHATSAPP_DISPLAY,
  WHATSAPP_NUMBER,
  type Product,
} from './catalog';
import {
  sellableStock,
  stockKey,
  type CategoryDef,
  type Db,
  type DbProduct,
  type HomeConfig,
  type Settings,
  type Storefront,
} from './store-types';

export const DATA_DIR = path.join(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// ── valores por defecto ─────────────────────────────────────

const TOPS = ['S', 'M', 'L', 'XL', 'XXL'];
const WAIST = ['38', '40', '42', '44', '46', '48'];
const SHOES = ['37', '38', '39', '40', '41', '42', '43', '44'];

const DEFAULT_CATEGORIES: CategoryDef[] = [
  { id: 'conjuntos', label: 'Conjuntos', visible: true, sizes: TOPS },
  { id: 'baggies', label: 'Baggies', visible: true, sizes: WAIST },
  { id: 'bermudas', label: 'Bermudas', visible: true, sizes: WAIST },
  { id: 'boxys', label: 'Boxys', visible: true, sizes: TOPS },
  { id: 'buzos', label: 'Buzos', visible: true, sizes: TOPS },
  { id: 'camperas', label: 'Camperas', visible: true, sizes: TOPS },
  { id: 'zapatillas', label: 'Zapatillas', visible: true, sizes: SHOES },
];

const DEFAULT_HOME: HomeConfig = {
  banner: true,
  promos: true,
  videoDrop: true,
  featuredSet: true,
  catalog: true,
  lookbook: true,
  instagram: true,
  videoDropId: VIDEO_DROP_ID,
  featuredSetId: FEATURED_SET_ID,
};

export const DEFAULT_SETTINGS: Settings = {
  transferDiscount: TRANSFER_DISCOUNT,
  freeShippingFrom: FREE_SHIPPING_FROM,
  maxInstallments: MAX_INSTALLMENTS,
  newDays: NEW_DAYS,
  lowStockThreshold: 3,
  whatsappNumber: WHATSAPP_NUMBER,
  whatsappDisplay: WHATSAPP_DISPLAY,
  instagramUrl: INSTAGRAM_URL,
  instagramHandle: INSTAGRAM_HANDLE,
  announcements: [
    'Sector 2x1 activo',
    `${Math.round(TRANSFER_DISCOUNT * 100)}% OFF abonando por transferencia`,
    '2 Baggies x $58.000',
    '2 Bermudas Baggies x $40.000',
    '2 Boxys x $26.000',
    'Envíos a todo el país',
    'Seguinos en IG @narel_local',
  ],
  shippingMethods: [
    { id: 'correo', label: 'Correo Argentino', price: 8500 },
    { id: 'viacargo', label: 'Vía Cargo', price: 9500 },
    { id: 'retiro', label: 'Retiro en local', price: 0, pickup: true },
  ],
  transferInfo: '',
  ownerName: 'Narel',
};

/** Stock inicial de demo, estable (siempre da lo mismo para el mismo producto/talle). */
function demoStock(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 7;
}

function seedProduct(p: Product): DbProduct {
  const now = new Date().toISOString();
  const stock: Record<string, number> = {};
  for (const g of p.sizeGroups) {
    for (const s of g.sizes) {
      stock[stockKey(g.label, s)] = p.soldOut || g.soldOut?.includes(s) ? 0 : demoStock(p.id + g.label + s);
    }
  }
  const { soldOut: _s, sizeGroups, ...rest } = p;
  return {
    ...rest,
    sizeGroups: sizeGroups.map((g) => ({ label: g.label, sizes: [...g.sizes] })),
    stock,
    visible: true,
    createdAt: p.addedAt,
    updatedAt: now,
  };
}

function seedDb(): Db {
  return {
    version: 1,
    products: SEED_PRODUCTS.map(seedProduct),
    categories: DEFAULT_CATEGORIES,
    promos: SEED_PROMOS.map((p) => ({ ...p, visible: true })),
    home: DEFAULT_HOME,
    settings: DEFAULT_SETTINGS,
    orders: [],
    returns: [],
  };
}

/** Completa campos nuevos si la base es de una versión anterior. */
function migrate(db: Partial<Db>): Db {
  const base = seedDb();
  return {
    version: 1,
    products: db.products ?? base.products,
    categories: db.categories ?? base.categories,
    promos: db.promos ?? base.promos,
    home: { ...base.home, ...db.home },
    settings: { ...base.settings, ...db.settings },
    orders: db.orders ?? [],
    returns: db.returns ?? [],
  };
}

// ── lectura / escritura ─────────────────────────────────────

type Store = { db: Db | null; mtime: number; chain: Promise<unknown> };
const g = globalThis as unknown as { __narelDb?: Store };
const store: Store = (g.__narelDb ??= { db: null, mtime: 0, chain: Promise.resolve() });

async function load(): Promise<Db> {
  try {
    const stat = await fs.stat(DB_FILE);
    if (store.db && stat.mtimeMs === store.mtime) return store.db;
    const raw = await fs.readFile(DB_FILE, 'utf8');
    store.db = migrate(JSON.parse(raw));
    store.mtime = stat.mtimeMs;
    return store.db;
  } catch (e: unknown) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    const db = seedDb();
    await save(db);
    return db;
  }
}

async function save(db: Db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, DB_FILE);
  const stat = await fs.stat(DB_FILE);
  store.db = db;
  store.mtime = stat.mtimeMs;
}

/** Copia de la base para leer (no la mutes: usá `mutateDb`). */
export async function readDb(): Promise<Db> {
  await store.chain.catch(() => {});
  return load();
}

/**
 * Cambia la base de forma segura: las escrituras van en fila, una por vez.
 * Si `fn` tira un error, no se guarda nada.
 */
export function mutateDb<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const run = store.chain.catch(() => {}).then(async () => {
    const current = await load();
    const draft: Db = structuredClone(current);
    const result = await fn(draft);
    await save(draft);
    return result;
  });
  store.chain = run;
  return run;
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
    })),
    soldOut: sellableStock(p) <= 0,
  };
}

/** Productos que se pueden mostrar: visibles, con foto y con la categoría visible. */
export function isPublished(p: DbProduct, db: Db) {
  const cat = db.categories.find((c) => c.id === p.category);
  return p.visible && p.images.length > 0 && (!cat || cat.visible);
}

export function buildStorefront(db: Db): Storefront {
  const { transferInfo: _t, ownerName: _o, ...settings } = db.settings;
  return {
    products: db.products.filter((p) => isPublished(p, db)).map(toStoreProduct),
    categories: db.categories,
    promos: db.promos,
    home: db.home,
    settings,
  };
}

/** Datos de la tienda para la request actual (se lee una sola vez por render). */
export const getStorefront = cache(async () => buildStorefront(await readDb()));

// ── ids ─────────────────────────────────────────────────────

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomCode(len = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}
export const newId = () => crypto.randomUUID();
