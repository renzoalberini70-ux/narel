// Entrada de la tienda en Cloudflare: el Worker de OpenNext con una copia de cada página buena adelante.
//
//   - Página pedida hace menos de FRESH: sale de la copia, sin ejecutar el sitio (casi sin procesador).
//   - Más vieja: sale la copia al instante y se renueva por detrás.
//   - Si el sitio falla (5xx), se muestra la última copia buena en lugar del error; sin copia, se reintenta.
//
// Solo páginas públicas de la tienda y fotos optimizadas. Nunca: panel, API, pedidos ni nada con cookies propias.
// La copia es por versión publicada: al publicar se empieza de cero.
import handler from '../.open-next/worker.js';
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from '../.open-next/worker.js';

const FRESH = 20_000; // cuánto puede tardar en verse un cambio del panel
const OLD = 10 * 60_000; // copia muy vieja: se espera la nueva (y si falla, se usa igual)
const KEEP = 24 * 60 * 60; // segundos que se guarda la última copia buena
const AT = 'x-narel-copia';
const RETRY = 'x-narel-reintento';

function copyKey(req, env) {
  if (req.method !== 'GET' || req.headers.has('next-action') || req.headers.has(RETRY)) return null;
  const url = new URL(req.url);
  const p = url.pathname;
  const image = p === '/_next/image';
  if (url.hostname.startsWith('panel.')) return null;
  if (!image && (p.startsWith('/_next') || p.startsWith('/api/') || p.startsWith('/panel') || p.startsWith('/pedido') || p.startsWith('/cdn-cgi') || /\.[a-z0-9]+$/i.test(p))) return null;
  const h = (n) => req.headers.get(n) ?? '';
  // las navegaciones dentro del sitio piden datos en vez de HTML; las fotos dependen del formato que acepta el navegador
  const kind = image ? (h('accept').includes('image/webp') ? 'webp' : 'img') : `${h('rsc')}-${h('next-router-prefetch')}-${h('rsc') ? h('next-router-state-tree') : ''}`;
  // sin parámetros de campañas (utm, fbclid…): es la misma página
  const search = image || h('rsc') ? url.search : '';
  const version = env.CF_VERSION_METADATA?.id ?? 'local';
  return { image, req: new Request(`https://narel-copias.internal/${version}/${url.hostname}${p}?k=${encodeURIComponent(kind)}&s=${encodeURIComponent(search)}`) };
}

const run = (req, env, ctx) => handler.fetch(req, env, ctx);

/** Ejecuta el sitio; si responde 5xx, prueba de nuevo (solo lecturas). */
async function runSafe(req, env, ctx) {
  let res;
  for (let i = 0; i < 3; i++) {
    try {
      if (i === 0 || !env.WORKER_SELF_REFERENCE) res = await run(req.clone(), env, ctx);
      else {
        const again = new Request(req.clone());
        again.headers.set(RETRY, String(i));
        res = await env.WORKER_SELF_REFERENCE.fetch(again);
      }
      if (res.status < 500) return res;
    } catch (e) {
      console.error('[copias]', e);
    }
  }
  return res ?? new Response('Probá de nuevo en un momento', { status: 503 });
}

export default {
  async fetch(req, env, ctx) {
    const key = copyKey(req, env);
    if (!key) return req.method === 'GET' && !req.headers.has(RETRY) ? runSafe(req, env, ctx) : run(req, env, ctx);

    const cache = caches.default;
    const copy = await cache.match(key.req).catch(() => undefined);
    const age = copy ? Date.now() - Number(copy.headers.get(AT)) : Infinity;
    const reply = (res, how) => {
      const out = new Response(res.body, res);
      if (!key.image) out.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
      out.headers.set('x-narel', how);
      return out;
    };

    const renew = async () => {
      const res = await runSafe(req, env, ctx);
      if (res.status === 200 && !res.headers.has('set-cookie')) {
        const save = new Response(res.clone().body, res);
        save.headers.set(AT, String(Date.now()));
        save.headers.set('Cache-Control', `public, max-age=${KEEP}`);
        save.headers.delete('vary');
        ctx.waitUntil(cache.put(key.req, save).catch(() => {}));
      }
      return res;
    };

    if (copy && (key.image || age < FRESH)) return reply(copy, 'copia');
    if (copy && age < OLD) {
      ctx.waitUntil(renew().then((r) => r.body?.cancel()).catch(() => {}));
      return reply(copy, 'copia-renovando');
    }
    const res = await renew();
    return res.status >= 500 && copy ? reply(copy, 'copia-respaldo') : reply(res, 'nueva');
  },
};
