// Configuración del adaptador OpenNext para correr la tienda en Cloudflare Workers.
// Todo entra en el plan gratuito de Cloudflare (sin tarjeta):
//  - caché de páginas y datos (ISR / unstable_cache) → KV, con pocas escrituras (cloudflare/incremental-cache.ts)
//  - invalidación por etiqueta cuando el panel guarda (revalidateTag / revalidatePath) → D1
//  - regeneración en segundo plano de páginas vencidas → Durable Object
// Si algún día la caché queda chica o se quiere consistencia inmediata en todo el mundo,
// se cambia KV por R2 (r2-incremental-cache): requiere activar R2 en la cuenta.
import { defineCloudflareConfig } from '@opennextjs/cloudflare/config';
import incrementalCache from './cloudflare/incremental-cache';
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache';
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue';

export default defineCloudflareConfig({
  incrementalCache,
  tagCache: d1NextTagCache,
  queue: doQueue,
  // las páginas ya generadas salen directo de la caché, sin levantar Next: usa muchísimo menos procesador por visita
  enableCacheInterception: true,
});
