// Dominios de producción: la tienda en NEXT_PUBLIC_SITE_URL y el panel en NEXT_PUBLIC_PANEL_URL
// (los dos se ponen en .env.cloudflare). Sin ellos (local, workers.dev) todo vive en el mismo host.
const clean = (u?: string) => (u ?? '').replace(/\/+$/, '');

export const SITE_URL = clean(process.env.NEXT_PUBLIC_SITE_URL);
export const PANEL_URL = clean(process.env.NEXT_PUBLIC_PANEL_URL);

const hostOf = (u: string) => {
  try {
    return u ? new URL(u).host : '';
  } catch {
    return '';
  }
};
export const SITE_HOST = hostOf(SITE_URL);
export const PANEL_HOST = hostOf(PANEL_URL);

/** Link absoluto a la tienda (para usar desde el panel, que puede estar en otro subdominio). */
export const storeUrl = (path = '/') => `${PANEL_HOST ? SITE_URL : ''}${path}`;
