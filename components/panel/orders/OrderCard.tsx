'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { isCourier } from '@/lib/courier';
import { depositOf, hasDeposit } from '@/lib/deposit';
import { useEffect, useState } from 'react';
import {
  MP_STATUS_LABEL,
  MP_TYPE_LABEL,
  ORDER_STATUS_LABEL,
  ORIGIN_LABEL,
  PAYMENT_CHOICES,
  PAYMENT_LABEL,
  type Order,
  type OrderStatus,
  type PaymentMethodId,
  receiptToReview,
} from '@/lib/store-types';
import { deleteOrder, saveOrderNote, setOrderPayment, setOrderStatus } from '@/app/panel/actions';
import { SITE_URL } from '@/lib/hosts';
import { useAction } from '../client';
import { Pill, btn, cls, inputCls } from '../ui';
import { priceKind } from '@/lib/combos';
import { firstNameOf, fmtDateTime, itemsSummary, money, waTo } from '../format';
import { statusTone } from './status';

type Props = { order: Order; settings: { transferInfo: string; whatsappDisplay: string } };

const signed = (n: number) => `${n < 0 ? '−' : '+'} ${money(Math.abs(n))}`;

export function OrderCard({ order: o, settings }: Props) {
  const { pending, exec } = useAction();
  const [shipping, setShipping] = useState(false);
  const [tracking, setTracking] = useState(o.shipping.tracking);
  const [note, setNote] = useState(o.internalNote);
  // dominio de la tienda para el link del pedido (recién en el navegador, para no romper la hidratación)
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(SITE_URL || window.location.origin), []);
  const missingData = !o.customer.name || !o.customer.phone;
  const promoPrice = o.quote.comboList - o.comboDiscount;
  const discount = o.subtotal - o.quote.fixedList + o.fixedCharge - o.total - o.comboDiscount - o.extraDiscount + o.shipping.cost;
  // "¡Hola Renzo!" con el nombre del cliente, o "¡Hola!" si no hay nombre
  const hola = `¡Hola${firstNameOf(o.customer.name) ? ` ${firstNameOf(o.customer.name)}` : ''}!`;
  const compra = itemsSummary(o.items) || 'tu pedido';

  // retiro en el local desde la web: se seña el 20% y el resto se cobra al retirar
  const deposit = o.origin === 'web' && hasDeposit(o.shipping.pickup, o.paymentMethod) ? depositOf(o.total) : 0;
  const rest = o.total - deposit;

  const go = (status: OrderStatus, msg: string, extra?: string) => exec(() => setOrderStatus(o.id, status, extra), msg);

  const templates = [
    {
      label: 'Datos de pago',
      text: `${hola} Gracias por tu compra de ${compra} en Narel. El total es ${money(o.total)}.${deposit ? ` Como retirás en el local, reservás con una seña del 20%: ${money(deposit)}, solo por transferencia, y el resto (${money(rest)}) lo abonás al retirar. Si preferís, podés transferir el total.` : ''}${settings.transferInfo ? `\n\n${settings.transferInfo}` : ''}${
        o.origin === 'web' ? `\n\nPodés ver el pedido y subir el comprobante acá: ${origin}/pedido/${o.code}` : '\n\nCuando transfieras mandanos el comprobante por acá.'
      }`,
    },
    {
      label: 'Pago recibido',
      text: `${hola} Recibimos ${deposit ? 'tu transferencia' : 'el pago'} de tu compra de ${compra}. Ya lo estamos preparando 🙌`,
    },
    o.shipping.pickup
      ? { label: 'Listo para retirar', text: `${hola} Tu compra de ${compra} ya está lista para retirar en el local.${deposit ? ` Si solo señaste, al retirar abonás el resto: ${money(rest)}.` : ''}` }
      : {
          label: 'Aviso de despacho',
          text: `${hola} Tu pedido de NAREL (${compra}) ya salió por ${o.shipping.methodLabel || 'correo'} 📦${
            o.shipping.tracking ? ` Tu número de seguimiento es: ${o.shipping.tracking} Lo podés seguir en la web de ${o.shipping.methodLabel || 'la empresa de envíos'}.` : ''
          } ¡Gracias por tu compra!`,
        },
  ];

  return (
    <article className={cls('rounded-lg border border-edge bg-surface', o.status === 'cancelado' && 'opacity-70')}>
      {/* cabecera */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 pt-5 md:px-6">
        <span className="font-mono text-[15px] font-medium">{o.code}</span>
        <Pill tone={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Pill>
        <Pill>{PAYMENT_LABEL[o.paymentMethod]}</Pill>
        {receiptToReview(o) && <Pill tone="red">Comprobante para revisar</Pill>}
        <Pill tone={o.origin === 'web' ? 'dark' : 'neutral'}>{ORIGIN_LABEL[o.origin]}</Pill>
        <span className="font-mono text-[12px] text-dim">{fmtDateTime(o.createdAt)}</span>
        <span className="ml-auto font-display text-2xl tabular-nums md:text-3xl">{money(o.total)}</span>
        {o.items.length > 0 && <p className="w-full font-grotesk text-[14px] font-medium">{itemsSummary(o.items, false)}</p>}
      </header>

      <div className="grid gap-6 px-5 py-5 md:px-6 lg:grid-cols-2 lg:gap-10">
        {/* cliente + envío */}
        <div>
          {missingData && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 bg-amber-400/10 px-3 py-2 font-grotesk text-[13px] text-amber-200">
              <span>Faltan datos del cliente{o.origin === 'web' ? ' — completalos con lo que te mande por WhatsApp' : ''}.</span>
              <Link href={`/panel/pedidos/${o.id}`} className="font-semibold underline">Completar</Link>
            </div>
          )}
          <p className="font-grotesk text-[17px] font-semibold">{o.customer.name || 'Cliente sin nombre'}</p>
          {o.customer.phone && (
            <p className="mt-0.5 font-grotesk text-[14px]">
              <a href={waTo(o.customer.phone)} target="_blank" rel="noopener noreferrer" className="underline decoration-fg/30 underline-offset-4 hover:decoration-fg">
                {o.customer.phone} · WhatsApp ↗
              </a>
            </p>
          )}
          {o.customer.email && (
            <p className="font-grotesk text-[14px] text-dim">
              <a href={`mailto:${o.customer.email}`} className="hover:underline">{o.customer.email}</a>
            </p>
          )}

          {(o.shipping.methodLabel || o.shipping.address) && (
            <div className="mt-4 border-l-2 border-edge pl-4 font-grotesk text-[14px] leading-relaxed">
              <p className="font-semibold">
                {o.shipping.pickup ? 'Retira en el local' : `Envío a domicilio${o.shipping.methodLabel ? ` · ${o.shipping.methodLabel}` : ''}`}{' '}
                {!o.shipping.pickup && <span className="font-mono text-[11px] font-normal">{o.shipping.cost ? money(o.shipping.cost) : isCourier(o.shipping.methodLabel ?? '') ? 'A COORDINAR' : 'GRATIS'}</span>}
              </p>
              {!o.shipping.pickup && (
                <>
                  {(o.shipping.city || o.shipping.province) && (
                    <p className="text-dim">{[o.shipping.city, o.shipping.province, o.shipping.zip].filter(Boolean).join(', ')}</p>
                  )}
                  {o.shipping.address && <p className="text-dim">{o.shipping.address}</p>}
                </>
              )}
              {o.customer.dni && <p className="text-dim">DNI {o.customer.dni}</p>}
              {o.shipping.tracking && (
                <p className="mt-1">
                  Seguimiento: <span className="font-mono text-[13px]">{o.shipping.tracking}</span>
                </p>
              )}
            </div>
          )}

          {o.note && <p className="mt-4 bg-canvas px-4 py-3 font-grotesk text-[14px] italic">“{o.note}”</p>}

          <PaymentInfo order={o} />
        </div>

        {/* prendas */}
        <div>
          <ul className="divide-y divide-edge">
            {o.items.map((i, k) => (
              <li key={k} className="flex items-center gap-3 py-2">
                <span className="h-11 w-9 shrink-0 overflow-hidden bg-raised">{i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0 flex-1 font-grotesk text-[14px]">
                  <strong className="font-semibold">{i.qty} ×</strong> {i.name} <span className="text-dim">· {i.variant} · {i.size}</span>
                </span>
                <span className="font-grotesk text-[14px] tabular-nums">{money(i.unitPrice * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-edge pt-3 font-grotesk text-[13px]">
            <Row label="Subtotal" value={money(o.subtotal)} />
            {discount > 0 && <Row label={`Descuento ${Math.round(o.discountPct * 100)}% (${PAYMENT_LABEL[o.paymentMethod].toLowerCase()})`} value={`− ${money(discount)}`} />}
            {o.comboDiscount > 0 && <Row label={`Combo 2x1 (${money(promoPrice)})`} value={`− ${money(o.comboDiscount)}`} />}
            {o.fixedCharge !== o.quote.fixedList && <Row label={`Prendas en promo: ${priceKind(o.paymentMethod) === 'cash' ? 'precio promocional' : 'precio de lista'} (${money(o.fixedCharge)})`} value={signed(o.fixedCharge - o.quote.fixedList)} />}
            {o.extraDiscount > 0 && <Row label="Descuento manual" value={`− ${money(o.extraDiscount)}`} />}
            {!o.shipping.pickup && o.shipping.methodLabel && <Row label="Envío" value={o.shipping.cost ? money(o.shipping.cost) : isCourier(o.shipping.methodLabel) ? 'A coordinar' : 'Gratis'} />}
            <Row label="Total" value={money(o.total)} strong />
            {deposit > 0 && <Row label="Seña mínima (20%): ver en el comprobante si pagó el total" value={money(deposit)} />}
            {deposit > 0 && <Row label="Resto a cobrar si solo señó" value={money(rest)} />}
          </dl>
        </div>
      </div>

      {/* acciones */}
      <footer className="flex flex-wrap items-center gap-3 border-t border-edge px-5 py-4 md:px-6">
        {o.status === 'esperando_pago' && (
          <>
            {o.paymentMethod === 'a_definir' ? (
              <select
                disabled={pending}
                defaultValue=""
                onChange={(e) => e.target.value && exec(() => setOrderPayment(o.id, e.target.value as PaymentMethodId), 'Medio de pago guardado')}
                className="border border-fg/25 bg-surface px-3 py-3 font-grotesk text-micro uppercase"
              >
                <option value="">¿Cómo paga?</option>
                {PAYMENT_CHOICES.filter((p) => p !== 'a_definir').map((p) => (
                  <option key={p} value={p}>{PAYMENT_LABEL[p]}</option>
                ))}
              </select>
            ) : null}
            <button disabled={pending} onClick={() => go('pagado', 'Marcado como pagado · stock descontado')} className={receiptToReview(o) ? btn.primary : btn.outline}>Marcar pagado</button>
          </>
        )}

        {o.status === 'pagado' && !shipping && (
          o.shipping.pickup ? (
            <button disabled={pending} onClick={() => go('entregado', 'Marcado como entregado')} className={btn.primary}>Entregado en el local</button>
          ) : (
            <button disabled={pending} onClick={() => setShipping(true)} className={btn.primary}>Marcar despachado</button>
          )
        )}
        {shipping && (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              go('despachado', 'Marcado como despachado', tracking).then(() => setShipping(false));
            }}
          >
            <input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Código de seguimiento (opcional)" className={`${inputCls} w-64 !py-2.5`} autoFocus />
            <button disabled={pending} className={btn.primary}>Confirmar</button>
            <button type="button" onClick={() => setShipping(false)} className={btn.link}>Volver</button>
          </form>
        )}

        {o.status === 'despachado' && (
          <button disabled={pending} onClick={() => go('entregado', 'Marcado como entregado')} className={btn.outline}>Marcar entregado</button>
        )}

        {o.status === 'cancelado' && (
          <>
            <button disabled={pending} onClick={() => go('esperando_pago', 'Pedido reactivado')} className={btn.outline}>Reactivar</button>
            <button
              disabled={pending}
              onClick={() => confirm(`¿Borrar definitivamente el pedido ${o.code}?`) && exec(() => deleteOrder(o.id), 'Pedido borrado')}
              className={btn.danger}
            >
              Borrar
            </button>
          </>
        )}

        {o.status !== 'cancelado' && (
          <Link href={`/panel/pedidos/${o.id}`} className={btn.link}>Editar</Link>
        )}

        {o.customer.phone && (
          <details className="relative">
            <summary className={`${btn.link} cursor-pointer list-none`}>Mensaje por WhatsApp ▾</summary>
            <div className="absolute left-0 z-20 mt-2 w-60 rounded-lg border border-edge bg-surface shadow-lg">
              {templates.map((t) => (
                <a key={t.label} href={waTo(o.customer.phone, t.text)} target="_blank" rel="noopener noreferrer" className="block px-4 py-2.5 font-grotesk text-[14px] hover:bg-canvas">
                  {t.label}
                </a>
              ))}
            </div>
          </details>
        )}

        {['esperando_pago', 'pagado'].includes(o.status) && (
          <button
            disabled={pending}
            onClick={() => confirm(`¿Cancelar el pedido ${o.code}?${o.stockApplied ? ' El stock vuelve a quedar disponible.' : ''}`) && go('cancelado', 'Pedido cancelado')}
            className={btn.danger}
          >
            Cancelar pedido
          </button>
        )}

        <details className="ml-auto w-full md:w-auto">
          <summary className="cursor-pointer text-right font-grotesk text-micro uppercase text-dim hover:text-fg">
            Notas e historial{o.internalNote ? ' •' : ''}
          </summary>
          <div className="mt-3 w-full space-y-3 md:w-[420px]">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Nota interna (solo la ves vos)" className={`${inputCls} text-[14px]`} />
            {note !== o.internalNote && (
              <button disabled={pending} onClick={() => exec(() => saveOrderNote(o.id, note), 'Nota guardada')} className={btn.small}>Guardar nota</button>
            )}
            <ul className="max-h-48 space-y-1 overflow-y-auto font-grotesk text-[12px] text-dim">
              {o.history.map((h, i) => (
                <li key={i}>
                  <span className="font-mono">{fmtDateTime(h.at)}</span> — {h.text}
                </li>
              ))}
            </ul>
          </div>
        </details>
      </footer>
    </article>
  );
}

/** Cobro del pedido: pagos de Mercado Pago y comprobante de transferencia. */
function PaymentInfo({ order: o }: { order: Order }) {
  if (!o.payments.length && !o.receiptUrl && !o.hasReceipt) {
    if (o.origin !== 'web' || o.status !== 'esperando_pago') return null;
    return (
      <p className="mt-4 border-l-2 border-edge pl-4 font-grotesk text-[13px] text-dim">
        {o.paymentMethod === 'transferencia'
          ? 'Todavía no subió el comprobante. Cuando veas la transferencia acreditada, marcalo pagado.'
          : 'Todavía no completó el pago en Mercado Pago. Cuando se apruebe, el pedido pasa solo a “Para preparar”.'}
      </p>
    );
  }
  return (
    <div className="mt-4 space-y-2 border-l-2 border-edge pl-4 font-grotesk text-[14px]">
      <p className="font-semibold">Cobro</p>
      {o.hasReceipt && !o.receiptUrl && <p className="text-dim">El cliente subió el comprobante, pero no se pudo abrir. Tocá “Actualizar”.</p>}
      {o.receiptUrl && (
        <p>
          <a href={o.receiptUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-fg/30 underline-offset-4 hover:decoration-fg">
            Ver comprobante de transferencia ↗
          </a>
          <span className="block text-[12px] text-dim">Revisá que la plata esté acreditada antes de marcarlo pagado.</span>
        </p>
      )}
      {o.payments.map((p) => (
        <div key={p.providerId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Pill tone={p.status === 'approved' ? 'dark' : 'neutral'}>{MP_STATUS_LABEL[p.status] ?? p.status}</Pill>
          <span className="tabular-nums">{money(p.amount)}</span>
          <span className="text-dim">
            Mercado Pago · {[MP_TYPE_LABEL[p.type] ?? p.type, p.method, p.installments > 1 ? `${p.installments} cuotas` : ''].filter(Boolean).join(' · ')}
          </span>
          <a
            href={`https://www.mercadopago.com.ar/activities?q=${p.providerId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[12px] text-dim hover:text-fg hover:underline"
          >
            #{p.providerId} ↗
          </a>
        </div>
      ))}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cls('flex justify-between gap-4', strong ? 'pt-1 text-[15px] font-semibold' : 'text-dim')}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
