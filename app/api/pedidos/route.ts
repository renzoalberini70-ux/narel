import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { publicClient } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { createPaymentLink, isGatewayMethod, onlinePaymentsReady } from '@/lib/payments/gateway';

/**
 * Checkout del carrito: registra el pedido (precios, descuento y envío los calcula la base) y
 * devuelve a dónde sigue el cliente:
 *  - crédito / débito / Mercado Pago / efectivo → link de pago de Mercado Pago
 *  - transferencia                     → /pedido/<código> con los datos bancarios y el comprobante
 * Queda en "Esperando pago"; pasa solo a "pagado" cuando Mercado Pago aprueba el pago
 * (o cuando el local confirma la transferencia en el panel).
 */
export async function POST(req: Request) {
  if (!rateLimit('pedido-web', 60, 60 * 60 * 1000)) return NextResponse.json({ error: 'Demasiados pedidos, probá en un rato' }, { status: 429 });

  let body: { code?: unknown; items?: unknown; customer?: unknown };
  try {
    const text = await req.text();
    if (text.length > 20_000) throw new Error('grande');
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });
  }

  const customer = body.customer && typeof body.customer === 'object' ? (body.customer as Record<string, unknown>) : null;
  if (!customer) return NextResponse.json({ error: 'Completá tus datos para hacer el pedido' }, { status: 400 });
  const method = String(customer.paymentMethod ?? '');

  const { data, error } = await publicClient().rpc('create_web_order', {
    p_code: String(body.code ?? ''),
    p_items: (Array.isArray(body.items) ? body.items : []) as never,
    p_customer: customer as never,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidatePath('/panel', 'layout');

  const order = data as { code: string };
  const statusPage = `/pedido/${order.code}`;
  // transferencia, o pago online todavía sin credenciales de Mercado Pago: el pedido queda registrado y
  // su página le dice al cliente cómo sigue (sin Mercado Pago, que escriba al local para coordinar el pago)
  if (!isGatewayMethod(method) || !onlinePaymentsReady()) return NextResponse.json({ ok: true, order, next: statusPage });

  try {
    const url = await createPaymentLink(order.code, req);
    return NextResponse.json({ ok: true, order, next: url, external: true });
  } catch (e) {
    // el pedido ya quedó registrado: desde su página puede reintentar el pago
    console.error('[pagos] no se pudo crear el link de pago', order.code, e);
    return NextResponse.json({ ok: true, order, next: `${statusPage}?error=link` });
  }
}
