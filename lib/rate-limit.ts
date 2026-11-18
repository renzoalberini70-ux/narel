// Límite simple en memoria (por proceso) para formularios públicos y el login.
import { headers } from 'next/headers';

const g = globalThis as unknown as { __narelRate?: Map<string, number[]> };
const hits = (g.__narelRate ??= new Map());

export function clientIp() {
  const h = headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'local';
}

/** true si todavía puede; false si superó `max` intentos en `windowMs`. */
export function rateLimit(bucket: string, max: number, windowMs: number) {
  const key = `${bucket}:${clientIp()}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t: number) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  return true;
}
