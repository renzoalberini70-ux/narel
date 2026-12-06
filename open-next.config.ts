// Configuración del adaptador OpenNext para correr la tienda en Cloudflare Workers.
// Todo entra en el plan gratuito de Cloudflare (sin tarjeta):
//  - caché de páginas y datos (ISR / unstable_cache) → KV
//  - invalidación por etiqueta cuando el panel guarda (revalidateTag / revalidatePath) → D1
//  - regeneración en segundo plano de páginas vencidas → Durable Object
// Si algún día la caché queda chica o se quiere consistencia inmediata en todo el mundo,
// se cambia KV por R2 (r2-incremental-cache): requiere activar R2 en la cuenta.
import { defineCloudflareConfig } from '@opennextjs/cloudflare/config';
import kvIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache';
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache';
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue';

export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  tagCache: d1NextTagCache,
  queue: doQueue,
});
