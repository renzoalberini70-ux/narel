import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { publicClient } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';

/**
 * Pedido iniciado desde el carrito ("Finalizar por WhatsApp").
 * Queda en "Esperando pago" sin datos del cliente: se completan desde el chat en el panel.
 * No toca el stock hasta que el pedido se marca como pagado (todo eso lo hace la base).
 */
export async function POST(req: Request) {
  if (!rateLimit('pedido-web', 15, 60 * 60 * 1000)) return NextResponse.json({ error: 'Demasiados pedidos' }, { status: 429 });

  let body: { code?: unknown; items?: unknown };
  try {
    const text = await req.text();
    if (text.length > 20_000) throw new Error('grande');
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });
  }

  const { error } = await publicClient().rpc('create_web_order', {
    p_code: String(body.code ?? ''),
    p_items: (Array.isArray(body.items) ? body.items : []) as never,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  revalidatePath('/panel', 'layout');
  return NextResponse.json({ ok: true });
}
