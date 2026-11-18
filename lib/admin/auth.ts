// Sesión del panel: cookie firmada con HMAC (Web Crypto → funciona en middleware y en Node).
// La contraseña sale de ADMIN_PASSWORD (.env.local). Cambiarla cierra todas las sesiones.

export const SESSION_COOKIE = 'narel_admin';
export const SESSION_DAYS = 30;

/** Contraseña configurada. En desarrollo, si no hay ninguna, usa "narel". En producción es obligatoria. */
export function adminPassword(): string | null {
  const p = process.env.ADMIN_PASSWORD;
  if (p) return p;
  return process.env.NODE_ENV === 'production' ? null : 'narel';
}

export const usingDefaultPassword = () => !process.env.ADMIN_PASSWORD;

async function hmacHex(key: string, msg: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, enc.encode(msg));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sessionToken(): Promise<string | null> {
  const pw = adminPassword();
  if (!pw) return null;
  return hmacHex(process.env.ADMIN_SECRET || pw, `narel-admin-v1:${pw}`);
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function isValidSession(value: string | undefined) {
  if (!value) return false;
  const t = await sessionToken();
  return !!t && safeEqual(t, value);
}

export async function checkPassword(input: string) {
  const pw = adminPassword();
  if (!pw) return false;
  // comparamos hashes para no filtrar la longitud
  const [a, b] = await Promise.all([hmacHex('cmp', input), hmacHex('cmp', pw)]);
  return safeEqual(a, b);
}
