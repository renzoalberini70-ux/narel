// Caché de páginas y datos (ISR / unstable_cache) de la tienda en Cloudflare, pensado para gastar
// lo mínimo de escrituras de KV (plan gratis: 1.000 por día).
//
// Reemplaza al kv-incremental-cache de OpenNext, que escribía en KV:
//   · en cada deploy, todas las páginas prerenderizadas (≈35 por deploy, sin vencimiento), y
//   · cada vez que una página o consulta vencía (60 s) y un visitante la pedía, aunque no hubiera cambiado nada.
//
// Cómo funciona ahora:
//   1. Lectura: KV → si no está, la versión prerenderizada del build (static assets, no gasta KV).
//      La "frescura" (lastModified) se toma del máximo entre la entrada y una marca en la Cache API.
//   2. Escritura (cuando Next regenera algo vencido). Las PÁGINAS se escriben siempre: la cola que las regenera
//      anota cuándo lo hizo y no repite hasta ver una copia más nueva. La marca de la Cache API es por centro de
//      datos y la cola corre en otro: sin escribir en KV, la página quedaba trabada con datos viejos hasta que
//      alguien guardara algo en el panel.
//      Los DATOS (unstable_cache / fetch) no pasan por la cola: se compara el contenido (sin headers volátiles
//      como date / request-id) y, si no cambió, solo se renueva la marca de frescura (caches.default, gratis).
//      Si cambió (por ejemplo, el dueño editó un producto), se escribe una sola vez, con vencimiento.
//   3. Toda escritura en KV lleva expirationTtl (30 días): las claves de builds viejos se borran solas.
//
// La Cache API es por centro de datos y puede vaciarse: en el peor caso la página se regenera de nuevo,
// se compara y tampoco se escribe. En workers.dev la Cache API no guarda nada (solo regenera más seguido).
import { createHash } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import staticAssetsCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';
import type { IncrementalCache } from '@opennextjs/aws/types/overrides.js';

type Entry = { value: Record<string, unknown>; lastModified?: number };
type KV = {
  get(key: string, type: 'json'): Promise<Entry | Record<string, unknown> | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
};

const BINDING = 'NEXT_INC_CACHE_KV';
/** Vencimiento de cada escritura en KV (mínimo pedido: 3600 s). */
const KV_TTL = 30 * 24 * 60 * 60;
/** Cuánto vive la marca de frescura en la Cache API. */
const MARK_TTL = 30 * 24 * 60 * 60;
const MARK_ORIGIN = 'https://narel-isr-cache.internal';

const env = () => getCloudflareContext().env as unknown as Record<string, unknown>;
const kv = () => env()[BINDING] as KV | undefined;
const buildTime = () => (globalThis as { __BUILD_TIMESTAMP_MS__?: number }).__BUILD_TIMESTAMP_MS__ ?? 0;

function kvKey(key: string, cacheType = 'cache') {
  const prefix = (env().NEXT_INC_CACHE_KV_PREFIX as string | undefined) ?? 'incremental-cache';
  const buildId = process.env.NEXT_BUILD_ID ?? 'no-build-id';
  const hash = createHash('sha256').update(key).digest('hex');
  return `${prefix}/${buildId}/${hash}.${cacheType}`.replace(/\/+/g, '/');
}

/** Contenido que importa para decidir si cambió (sin headers: date, request-id, cf-ray… cambian siempre). */
function fingerprint(value: unknown): string {
  return JSON.stringify(value, (k, v) => (k === 'headers' || k === 'revalidate' || k === 'lastModified' ? undefined : v));
}

// ── marcas de frescura en la Cache API ─────────────────────
const cacheApi = () => (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
const markUrl = (k: string) => `${MARK_ORIGIN}/${encodeURIComponent(k)}`;

async function readMark(k: string): Promise<number> {
  try {
    const res = await cacheApi()?.match(markUrl(k));
    return res ? Number(await res.text()) || 0 : 0;
  } catch {
    return 0;
  }
}
async function writeMark(k: string, at: number) {
  try {
    await cacheApi()?.put(markUrl(k), new Response(String(at), { headers: { 'Cache-Control': `max-age=${MARK_TTL}` } }));
  } catch {
    /* sin Cache API (workers.dev / local): no pasa nada */
  }
}
async function dropMark(k: string) {
  try {
    await cacheApi()?.delete(markUrl(k));
  } catch {
    /* idem */
  }
}

async function readEntry(key: string, cacheType: string): Promise<Entry | null> {
  const store = kv();
  if (store) {
    try {
      const e = await store.get(kvKey(key, cacheType), 'json');
      if (e) return 'lastModified' in e ? (e as Entry) : { value: e as Record<string, unknown>, lastModified: buildTime() };
    } catch (err) {
      console.error('[cache] KV get', err);
    }
  }
  // prerender del build (copiado a los assets por scripts/cloudflare.mjs)
  if (cacheType === 'cache' || cacheType === 'fetch') {
    const s = await staticAssetsCache.get(key, cacheType).catch(() => null);
    if (s) return s as unknown as Entry;
  }
  return null;
}

const cache = {
  name: 'narel-kv-dedup-cache',

  async get(key: string, cacheType = 'cache') {
    const entry = await readEntry(key, cacheType);
    if (!entry) return null;
    const mark = await readMark(kvKey(key, cacheType));
    return { ...entry, lastModified: Math.max(entry.lastModified ?? 0, mark) };
  },

  async set(key: string, value: Record<string, unknown>, cacheType = 'cache') {
    const k = kvKey(key, cacheType);
    const now = Date.now();
    const current = cacheType === 'cache' ? null : await readEntry(key, cacheType);
    if (current && fingerprint(current.value) === fingerprint(value)) {
      // mismo contenido: no se gasta una escritura de KV, solo se marca como recién regenerado
      await writeMark(k, now);
      return;
    }
    const store = kv();
    if (!store) return;
    try {
      await store.put(k, JSON.stringify({ value, lastModified: now }), { expirationTtl: KV_TTL });
      await writeMark(k, now);
    } catch (err) {
      console.error('[cache] KV put', err);
    }
  },

  async delete(key: string) {
    const k = kvKey(key, 'cache');
    await dropMark(k);
    try {
      await kv()?.delete(k);
    } catch (err) {
      console.error('[cache] KV delete', err);
    }
  },
};

// la forma de los valores la maneja Next; acá solo se guardan y comparan como JSON
const incrementalCache = cache as unknown as IncrementalCache;
export default incrementalCache;
