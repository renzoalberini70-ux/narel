'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ShippingQuote } from '@/lib/store-types';

/** Código postal recordado entre el producto, el carrito y el checkout (solo en este navegador). */
const CP_KEY = 'narel-cp';
const memo = new Map<string, Extract<ShippingQuote, { ok: true }>>();

export const normalizeCp = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
/** "3000", "S3000", "S3000ABC" */
export const isValidCp = (v: string) => /^[A-Z]?\d{4}([A-Z]{3})?$/.test(normalizeCp(v));

export function savedCp() {
  try {
    return localStorage.getItem(CP_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Consulta /api/envio. Mismo cálculo que hace la base al cobrar. */
export async function fetchQuote(cp: string): Promise<Extract<ShippingQuote, { ok: true }>> {
  const key = normalizeCp(cp);
  const hit = memo.get(key);
  if (hit) return hit;
  const res = await fetch(`/api/envio?cp=${encodeURIComponent(key)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || 'No pudimos calcular el envío, probá de nuevo');
  memo.set(key, data);
  try {
    localStorage.setItem(CP_KEY, key);
  } catch {}
  return data;
}

/** Estado del calculador: cp escrito, cotización y error. Arranca con el último código usado. */
export function useShippingQuote() {
  const [cp, setCp] = useState('');
  const [quote, setQuote] = useState<Extract<ShippingQuote, { ok: true }> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const calc = useCallback(async (value: string) => {
    if (!isValidCp(value)) {
      setQuote(null);
      setError('Ingresá los 4 números de tu código postal');
      return null;
    }
    setLoading(true);
    setError('');
    try {
      const q = await fetchQuote(value);
      setQuote(q);
      return q;
    } catch (e) {
      setQuote(null);
      setError((e as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const s = savedCp();
    if (s) {
      setCp(s);
      calc(s);
    }
  }, [calc]);

  return { cp, setCp: (v: string) => setCp(normalizeCp(v)), quote, error, loading, calc, clear: () => (setQuote(null), setError('')) };
}
