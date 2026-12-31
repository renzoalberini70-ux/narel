// ─────────────────────────────────────────────────────────────
// Mercado Pago (Checkout Pro) por API REST. SOLO servidor: usa MP_ACCESS_TOKEN.
//
// Variables (en .env.local / en el hosting, nunca con NEXT_PUBLIC_):
//   MP_ACCESS_TOKEN     Access token de la cuenta (Mercado Pago → Tus integraciones → Credenciales).
//                       Con el de prueba (TEST-…) se usa el sandbox.
//   MP_WEBHOOK_SECRET   Clave secreta de las notificaciones (Webhooks). Opcional pero recomendada:
//                       igual cada aviso se confirma consultando el pago en la API.
// ─────────────────────────────────────────────────────────────
import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://api.mercadopago.com';
const TOKEN = process.env.MP_ACCESS_TOKEN ?? '';
const WEBHOOK_SECRET = process.env.MP_WEBHOOK_SECRET ?? '';

export const mpConfigured = () => TOKEN.length > 0;
export const mpSandbox = () => TOKEN.startsWith('TEST-');

/** Estado de un pago tal como lo devuelve /v1/payments. */
export type MpPayment = {
  id: number;
  status: string;
  status_detail?: string;
  external_reference?: string | null;
  transaction_amount?: number;
  payment_method_id?: string;
  payment_type_id?: string;
  installments?: number;
  transaction_details?: { external_resource_url?: string | null; total_paid_amount?: number };
};

async function mp<T>(path: string, init?: RequestInit & { idempotencyKey?: string }): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      ...(init?.idempotencyKey ? { 'X-Idempotency-Key': init.idempotencyKey } : {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Mercado Pago respondió ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json() as Promise<T>;
}

export type PreferenceInput = {
  code: string;
  title: string;
  total: number;
  /** Qué medios se ofrecen en el checkout de Mercado Pago. */
  mode: 'credito' | 'debito' | 'tarjeta' | 'mercadopago' | 'efectivo';
  /** Pedido viejo ('tarjeta') con prendas en promo: se cobró a precio de crédito, así que no se ofrece débito. */
  combo: boolean;
  /** Pedido viejo: 'mercadopago' se cobró a precio de lista, así que se paga con cualquier medio y en cuotas. */
  legacy: boolean;
  maxInstallments: number;
  payer: { name: string; email: string; phone: string; dni: string };
  siteUrl: string;
};

/**
 * Tipos de pago que NO se ofrecen. Crédito y débito tienen distinto precio: con uno no se puede pagar con el otro.
 * 'mercadopago' lleva el precio de transferencia: solo dinero en cuenta o transferencia (ni tarjetas, ni cupones,
 * ni Cuotas sin Tarjeta, que para Mercado Pago es 'digital_currency' / consumer_credits).
 * 'tarjeta' es de los pedidos viejos (crédito o débito).
 */
export const excludedTypes = (mode: PreferenceInput['mode'], combo: boolean, legacy = false): string[] =>
  ({
    credito: ['debit_card', 'ticket', 'atm', 'bank_transfer'],
    debito: ['credit_card', 'prepaid_card', 'ticket', 'atm', 'bank_transfer'],
    tarjeta: ['ticket', 'atm', 'bank_transfer', ...(combo ? ['debit_card', 'prepaid_card'] : [])],
    efectivo: ['credit_card', 'debit_card', 'prepaid_card', 'atm', 'bank_transfer'],
    mercadopago: legacy ? [] : ['credit_card', 'debit_card', 'prepaid_card', 'digital_currency', 'ticket', 'atm'],
  })[mode];

/**
 * Crea el link de pago (preferencia). El monto es el total del pedido calculado por la base
 * (con descuento y envío), en un solo renglón para que no haya diferencias de redondeo.
 */
export async function createPreference(p: PreferenceInput) {
  const back = `${p.siteUrl}/pedido/${p.code}`;
  const https = p.siteUrl.startsWith('https://');
  const [first, ...rest] = p.payer.name.trim().split(/\s+/);
  const phone = p.payer.phone.replace(/\D/g, '');

  const exclude = excludedTypes(p.mode, p.combo, p.legacy);
  const oneInstallment = p.mode === 'efectivo' || p.mode === 'debito' || (p.mode === 'mercadopago' && !p.legacy);

  const body = {
    items: [{ id: p.code, title: p.title.slice(0, 250), quantity: 1, unit_price: Math.round(p.total), currency_id: 'ARS' }],
    payer: {
      name: first ?? '',
      surname: rest.join(' '),
      ...(p.payer.email ? { email: p.payer.email } : {}),
      ...(phone ? { phone: { number: phone } } : {}),
      ...(/^\d{7,9}$/.test(p.payer.dni) ? { identification: { type: 'DNI', number: p.payer.dni } } : {}),
    },
    external_reference: p.code,
    metadata: { order_code: p.code },
    statement_descriptor: 'NAREL',
    back_urls: { success: back, pending: back, failure: back },
    // auto_return y notification_url necesitan una URL pública (en local se sincroniza al volver)
    ...(https ? { auto_return: 'approved', notification_url: `${p.siteUrl}/api/pagos/mercadopago/webhook?source_news=webhooks` } : {}),
    payment_methods: {
      excluded_payment_types: exclude.map((id) => ({ id })),
      installments: oneInstallment ? 1 : Math.max(1, p.maxInstallments),
    },
    // el cupón de Pago Fácil / Rapipago vence a los 3 días
    ...(p.mode === 'efectivo' ? { date_of_expiration: new Date(Date.now() + 3 * 864e5).toISOString() } : {}),
  };

  const pref = await mp<{ id: string; init_point: string; sandbox_init_point: string }>('/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify(body),
    idempotencyKey: `${p.code}-${p.mode}-${Math.round(p.total)}-${Date.now()}`,
  });
  return { id: pref.id, url: mpSandbox() ? pref.sandbox_init_point || pref.init_point : pref.init_point };
}

export const getPayment = (id: string) => mp<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);

/** Pagos de un pedido (por external_reference = código del pedido), el más nuevo primero. */
export async function searchPayments(code: string) {
  const r = await mp<{ results: MpPayment[] }>(`/v1/payments/search?external_reference=${encodeURIComponent(code)}&sort=date_created&criteria=desc&limit=20`);
  return r.results ?? [];
}

/**
 * Firma del webhook (header x-signature: "ts=…,v1=…").
 * manifest = "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"  ·  v1 = HMAC-SHA256(secret, manifest)
 * Sin MP_WEBHOOK_SECRET no se puede validar: devuelve true y el pago igual se confirma contra la API.
 */
export function verifyWebhookSignature(headers: Headers, dataId: string) {
  if (!WEBHOOK_SECRET) return true;
  const sig = headers.get('x-signature') ?? '';
  const requestId = headers.get('x-request-id') ?? '';
  const parts = Object.fromEntries(sig.split(',').map((kv) => kv.trim().split('=', 2) as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `${id ? `id:${id};` : ''}${requestId ? `request-id:${requestId};` : ''}ts:${parts.ts};`;
  const expected = createHmac('sha256', WEBHOOK_SECRET).update(manifest).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
