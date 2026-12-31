// ─────────────────────────────────────────────────────────────
// Pasarela de pago de la tienda. SOLO servidor.
//
//   PAYMENTS_KEY   clave larga y aleatoria que habilita a este servidor a confirmar pagos en la base
//                  (la base guarda solo su hash). Se genera con `npm run pay:key`.
//   SITE_URL       URL pública de la tienda (https://…). Mercado Pago vuelve ahí y manda los avisos.
//
// Medios: transferencia (datos bancarios + comprobante), y por Mercado Pago:
// credito y debito (cada uno solo con sus tarjetas), mercadopago (dinero en cuenta o transferencia) y efectivo (Pago Fácil / Rapipago).
// ─────────────────────────────────────────────────────────────
import { publicClient, getStorefront } from '@/lib/db';
import type { PaymentMethodId } from '@/lib/store-types';
import { createPreference, getPayment, mpConfigured, searchPayments, type MpPayment } from './mercadopago';

const KEY = process.env.PAYMENTS_KEY ?? '';

/** Medios que se cobran con Mercado Pago. */
export const GATEWAY_METHODS = ['credito', 'debito', 'tarjeta', 'mercadopago', 'efectivo'] as const satisfies readonly PaymentMethodId[];
export type GatewayMethod = (typeof GATEWAY_METHODS)[number];
export const isGatewayMethod = (m: string): m is GatewayMethod => (GATEWAY_METHODS as readonly string[]).includes(m);

/** ¿Está todo para cobrar online? (si no, la tienda solo ofrece transferencia) */
export const onlinePaymentsReady = () => mpConfigured() && KEY.length >= 32;

export function siteUrl(req?: Request) {
  const env = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
  if (env) return env;
  if (req) return new URL(req.url).origin;
  return 'http://localhost:3000';
}

type GatewayOrder = {
  code: string;
  status: string;
  paymentMethod: PaymentMethodId;
  total: number;
  combo?: boolean;
  /** Reglas de precio con que se hizo (ver lib/combos.ts). */
  rules?: number;
  name: string;
  email: string;
  phone: string;
  dni: string;
  items: { name: string; size: string; qty: number }[];
};

/** Arma (o rearma) el link de pago de Mercado Pago de un pedido web que espera el pago. */
export async function createPaymentLink(code: string, req?: Request) {
  if (!onlinePaymentsReady()) throw new Error('El pago online no está disponible en este momento');
  const sb = publicClient();
  const { data, error } = await sb.rpc('gateway_order', { p_key: KEY, p_code: code });
  if (error) throw new Error(error.message);
  const o = data as unknown as GatewayOrder | null;
  if (!o) throw new Error('El pedido no existe');
  if (o.status !== 'esperando_pago') throw new Error('Este pedido ya no está esperando el pago');
  if (!isGatewayMethod(o.paymentMethod)) throw new Error('Este pedido se paga por transferencia');

  const { settings } = await getStorefront();
  const units = o.items.reduce((n, i) => n + i.qty, 0);
  const title = `Narel · Pedido #${o.code}` + (o.items.length === 1 ? ` · ${o.items[0].name}` : ` · ${units} prendas`);
  const pref = await createPreference({
    code: o.code,
    title,
    total: Number(o.total),
    mode: o.paymentMethod,
    combo: !!o.combo,
    legacy: o.rules !== 2,
    maxInstallments: settings.maxInstallments,
    payer: { name: o.name, email: o.email, phone: o.phone, dni: o.dni },
    siteUrl: siteUrl(req),
  });
  await sb.rpc('gateway_set_preference', { p_key: KEY, p_code: o.code, p_preference_id: pref.id });
  return pref.url;
}

/** Guarda en la base el estado de un pago de Mercado Pago. Devuelve el estado del pedido. */
export async function recordPayment(p: MpPayment) {
  const code = p.external_reference ?? '';
  if (!/^[A-Z2-9]{8}$/.test(code)) return null; // pago que no es de la tienda
  const { data, error } = await publicClient().rpc('gateway_record_payment', {
    p_key: KEY,
    p: {
      orderCode: code,
      providerId: String(p.id),
      status: p.status,
      statusDetail: p.status_detail ?? '',
      method: p.payment_method_id ?? '',
      type: p.payment_type_id ?? '',
      installments: p.installments ?? 1,
      amount: p.transaction_amount ?? 0,
      ticketUrl: p.transaction_details?.external_resource_url ?? '',
    },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** Aviso de Mercado Pago (webhook) o vuelta del checkout: consulta el pago en la API y lo guarda. */
export async function syncPayment(paymentId: string) {
  if (!onlinePaymentsReady() || !/^\d{1,20}$/.test(paymentId)) return null;
  return recordPayment(await getPayment(paymentId));
}

/**
 * Busca en Mercado Pago todos los pagos de un pedido y los guarda.
 * Lo usa la página del pedido: así el estado se actualiza aunque el aviso no haya llegado
 * (por ejemplo en local, donde Mercado Pago no puede llamar al servidor).
 */
export async function syncOrderPayments(code: string) {
  if (!onlinePaymentsReady()) return;
  const list = await searchPayments(code);
  // primero los viejos, así el último estado es el que queda
  for (const p of list.reverse()) {
    if (p.external_reference === code) await recordPayment(p);
  }
}
