import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { STORE_TAG } from '@/lib/db';
import { verifyWebhookSignature } from '@/lib/payments/mercadopago';
import { syncPayment } from '@/lib/payments/gateway';

/**
 * Avisos de Mercado Pago (Webhooks, evento "Pagos").
 * El aviso solo dice "cambió el pago N": el estado real se consulta en la API de Mercado Pago
 * con nuestro token, así que un aviso falso no puede aprobar nada.
 * Responde 200 rápido; si falla al guardar responde 500 y Mercado Pago reintenta.
 *
 * URL a configurar en Mercado Pago → Tus integraciones → Webhooks:
 *   https://<tu-dominio>/api/pagos/mercadopago/webhook
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
  const type = body.type ?? body.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '';
  const id = String(url.searchParams.get('data.id') ?? body.data?.id ?? url.searchParams.get('id') ?? '');

  if (type !== 'payment' || !id) return NextResponse.json({ ok: true, ignored: true });
  if (!verifyWebhookSignature(req.headers, id)) return NextResponse.json({ error: 'firma inválida' }, { status: 401 });

  try {
    const status = await syncPayment(id);
    if (status) {
      revalidatePath('/panel', 'layout');
      revalidateTag(STORE_TAG); // el pago mueve stock: que la tienda no muestre disponible algo que se agotó
    }
    return NextResponse.json({ ok: true, status });
  } catch (e) {
    console.error('[pagos] webhook', id, e);
    return NextResponse.json({ error: 'no se pudo procesar' }, { status: 500 });
  }
}

export function GET() {
  return NextResponse.json({ ok: true });
}
