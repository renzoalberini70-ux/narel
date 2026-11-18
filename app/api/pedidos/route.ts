import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { mutateDb, newId } from '@/lib/db';
import { buildItems, nowIso, recalc } from '@/lib/admin/orders';
import { rateLimit } from '@/lib/rate-limit';
import type { Order } from '@/lib/store-types';

/**
 * Pedido iniciado desde el carrito ("Finalizar por WhatsApp").
 * Queda en "Esperando pago" sin datos del cliente: se completan desde el chat en el panel.
 * No toca el stock hasta que el pedido se marca como pagado.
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

  const code = String(body.code ?? '');
  if (!/^[A-Z2-9]{8}$/.test(code)) return NextResponse.json({ error: 'Código inválido' }, { status: 400 });

  try {
    await mutateDb((db) => {
      if (db.orders.some((o) => o.code === code)) return; // reintento del mismo pedido
      const items = buildItems(db, body.items as never, false);
      const now = nowIso();
      const order: Order = {
        id: newId(),
        code,
        createdAt: now,
        updatedAt: now,
        origin: 'web',
        status: 'esperando_pago',
        paymentMethod: 'a_definir',
        customer: { name: '', phone: '', email: '', dni: '' },
        shipping: { methodId: '', methodLabel: '', pickup: false, address: '', city: '', province: '', zip: '', cost: 0, tracking: '' },
        items,
        discountPct: 0,
        extraDiscount: 0,
        subtotal: 0,
        total: 0,
        note: '',
        internalNote: '',
        stockApplied: false,
        history: [{ at: now, text: 'Pedido iniciado desde la web (carrito → WhatsApp)' }],
      };
      recalc(order);
      db.orders.unshift(order);
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
  revalidatePath('/panel', 'layout');
  return NextResponse.json({ ok: true });
}
