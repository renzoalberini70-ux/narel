import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { publicClient } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';

/**
 * Checkout del carrito: registra el pedido con los datos del cliente y devuelve el resumen
 * (descuento, envío y total calculados por la base) para armar el mensaje de WhatsApp.
 * Queda en "Esperando pago"; el stock se descuenta cuando el local lo marca como pagado.
 */
export async function POST(req: Request) {
  if (!rateLimit('pedido-web', 15, 60 * 60 * 1000)) return NextResponse.json({ error: 'Demasiados pedidos' }, { status: 429 });

  let body: { code?: unknown; items?: unknown; customer?: unknown };
  try {
    const text = await req.text();
    if (text.length > 20_000) throw new Error('grande');
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });
  }

  const customer = body.customer && typeof body.customer === 'object' ? body.customer : undefined;
  const { data, error } = await publicClient().rpc('create_web_order', {
    p_code: String(body.code ?? ''),
    p_items: (Array.isArray(body.items) ? body.items : []) as never,
    ...(customer ? { p_customer: customer as never } : {}),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidatePath('/panel', 'layout');
  return NextResponse.json({ ok: true, order: data });
}
