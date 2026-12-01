import { NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { createPaymentLink } from '@/lib/payments/gateway';

/** "Pagar ahora" desde /pedido/<código>: rearma el link de pago de Mercado Pago (reintento, pago rechazado, cupón vencido). */
export async function POST(req: Request) {
  if (!rateLimit('pago-link', 20, 60 * 60 * 1000)) return NextResponse.json({ error: 'Demasiados intentos, probá en un rato' }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const code = String(body?.code ?? '').toUpperCase();
  if (!/^[A-Z2-9]{8}$/.test(code)) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });
  try {
    return NextResponse.json({ url: await createPaymentLink(code, req) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.startsWith('Mercado Pago respondió') ? 'No pudimos conectar con Mercado Pago, probá de nuevo' : (e as Error).message }, { status: 400 });
  }
}
