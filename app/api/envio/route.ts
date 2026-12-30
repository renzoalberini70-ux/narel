import { NextResponse } from 'next/server';
import { publicClient } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Calculador de envío: /api/envio?cp=3000 (también "S3000" o "S3000ABC").
 * La zona, la provincia y los precios los resuelve la base (shipping_quote), la misma cuenta que
 * usa create_web_order al cobrar: lo que ve el cliente acá es lo que se le cobra.
 */
export async function GET(req: Request) {
  const cp = (new URL(req.url).searchParams.get('cp') ?? '').trim().toUpperCase();
  if (!/^[A-Z]?\s*\d{4}\s*([A-Z]{3})?$/.test(cp)) return NextResponse.json({ ok: false, error: 'Ingresá los 4 números de tu código postal' }, { status: 400 });
  if (!rateLimit('envio', 600, 10 * 60 * 1000)) return NextResponse.json({ ok: false, error: 'Demasiadas consultas, probá en un rato' }, { status: 429 });

  const { data, error } = await publicClient().rpc('shipping_quote', { p_zip: cp });
  if (error) return NextResponse.json({ ok: false, error: 'No pudimos calcular el envío, probá de nuevo' }, { status: 500 });
  const q = data as { ok: boolean } | null;
  if (!q?.ok) return NextResponse.json({ ok: false, error: 'No encontramos ese código postal. Revisalo e intentá de nuevo.' }, { status: 404 });
  return NextResponse.json(q, { headers: { 'Cache-Control': 'private, max-age=300' } });
}
