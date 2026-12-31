'use client';

import { useCallback, useEffect, useState } from 'react';
import { COURIER_CP, isCourier } from '@/lib/courier';
import type { ShippingQuote } from '@/lib/store-types';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/lib/supabase/env';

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

const NO_ANSWER = 'No pudimos calcular el envío, probá de nuevo';

/** Le pregunta directo a la base (shipping_quote, pública). null = no respondió. */
async function quoteFromDb(zip: string): Promise<ShippingQuote | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/shipping_quote`, {
      method: 'POST',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_zip: zip }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** Respaldo por el servidor de la tienda. */
async function quoteFromSite(zip: string): Promise<ShippingQuote | null> {
  try {
    const res = await fetch(`/api/envio?cp=${encodeURIComponent(zip)}`, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    return data.ok || res.status === 404 ? data : null;
  } catch {
    return null;
  }
}

/** Cotiza el envío: mismo cálculo que hace la base al cobrar. Si falla un camino, prueba el otro. */
export async function fetchQuote(cp: string): Promise<Extract<ShippingQuote, { ok: true }>> {
  const key = normalizeCp(cp);
  const hit = memo.get(key);
  if (hit) return hit;
  const data = (await quoteFromDb(key)) ?? (await quoteFromSite(key)) ?? (await quoteFromDb(key));
  if (!data) throw new Error(NO_ANSWER);
  if (!data.ok) throw new Error('No encontramos ese código postal. Revisalo e intentá de nuevo.');
  // el cadete solo llega a Santa Fe capital
  if (data.zip !== COURIER_CP) data.methods = data.methods.filter((m) => !isCourier(m.label));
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
