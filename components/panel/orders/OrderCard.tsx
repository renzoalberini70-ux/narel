'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useState } from 'react';
import {
  ORDER_STATUS_LABEL,
  ORIGIN_LABEL,
  PAYMENT_LABEL,
  type Order,
  type OrderStatus,
  type PaymentMethodId,
} from '@/lib/store-types';
import { deleteOrder, saveOrderNote, setOrderPayment, setOrderStatus } from '@/app/panel/actions';
import { useAction } from '../client';
import { Pill, btn, cls, inputCls } from '../ui';
import { fmtDateTime, money, waTo } from '../format';
import { statusTone } from './status';

type Props = { order: Order; settings: { transferInfo: string; whatsappDisplay: string } };

export function OrderCard({ order: o, settings }: Props) {
  const { pending, exec } = useAction();
  const [shipping, setShipping] = useState(false);
  const [tracking, setTracking] = useState(o.shipping.tracking);
  const [note, setNote] = useState(o.internalNote);
  const missingData = !o.customer.name || !o.customer.phone;
  const discount = o.subtotal - o.total - o.extraDiscount + o.shipping.cost;
  const firstName = o.customer.name.split(' ')[0] || '';

  const go = (status: OrderStatus, msg: string, extra?: string) => exec(() => setOrderStatus(o.id, status, extra), msg);

  const templates = [
    {
      label: 'Datos de pago',
      text: `¡Hola ${firstName}! Gracias por tu pedido #${o.code} en Narel. El total es ${money(o.total)}.${settings.transferInfo ? `\n\n${settings.transferInfo}` : ''}\n\nCuando transfieras mandanos el comprobante por acá.`,
    },
    {
      label: 'Pago recibido',
      text: `¡Hola ${firstName}! Recibimos el pago de tu pedido #${o.code}. Ya lo estamos preparando 🙌`,
    },
    o.shipping.pickup
      ? { label: 'Listo para retirar', text: `¡Hola ${firstName}! Tu pedido #${o.code} ya está listo para retirar en el local.` }
      : {
          label: 'Aviso de despacho',
          text: `¡Hola ${firstName}! Tu pedido #${o.code} ya salió por ${o.shipping.methodLabel || 'correo'}.${o.shipping.tracking ? ` Código de seguimiento: ${o.shipping.tracking}` : ''}`,
        },
  ];

  return (
    <article className={cls('border border-line bg-white', o.status === 'cancelado' && 'opacity-70')}>
      {/* cabecera */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 pt-5 md:px-6">
        <span className="font-mono text-[15px] font-medium">{o.code}</span>
        <Pill tone={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Pill>
        <Pill>{PAYMENT_LABEL[o.paymentMethod]}</Pill>
        <Pill tone={o.origin === 'web' ? 'dark' : 'neutral'}>{ORIGIN_LABEL[o.origin]}</Pill>
        <span className="font-mono text-[12px] text-mute">{fmtDateTime(o.createdAt)}</span>
        <span className="ml-auto font-display text-2xl tabular-nums md:text-3xl">{money(o.total)}</span>
      </header>

      <div className="grid gap-6 px-5 py-5 md:px-6 lg:grid-cols-2 lg:gap-10">
        {/* cliente + envío */}
        <div>
          {missingData && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 bg-amber-50 px-3 py-2 font-grotesk text-[13px] text-amber-900">
              <span>Faltan datos del cliente{o.origin === 'web' ? ' — completalos con lo que te mande por WhatsApp' : ''}.</span>
              <Link href={`/panel/pedidos/${o.id}`} className="font-semibold underline">Completar</Link>
            </div>
          )}
          <p className="font-grotesk text-[17px] font-semibold">{o.customer.name || 'Cliente sin nombre'}</p>
          {o.customer.phone && (
            <p className="mt-0.5 font-grotesk text-[14px]">
              <a href={waTo(o.customer.phone)} target="_blank" rel="noopener noreferrer" className="underline decoration-coal/30 underline-offset-4 hover:decoration-coal">
                {o.customer.phone} · WhatsApp ↗
              </a>
            </p>
          )}
          {o.customer.email && (
            <p className="font-grotesk text-[14px] text-mute">
              <a href={`mailto:${o.customer.email}`} className="hover:underline">{o.customer.email}</a>
            </p>
          )}

          {(o.shipping.methodLabel || o.shipping.address) && (
            <div className="mt-4 border-l-2 border-line pl-4 font-grotesk text-[14px] leading-relaxed">
              <p className="font-semibold">
                {o.shipping.pickup ? 'Retira en el local' : `Envío a domicilio${o.shipping.methodLabel ? ` · ${o.shipping.methodLabel}` : ''}`}{' '}
                {!o.shipping.pickup && <span className="font-mono text-[11px] font-normal">{o.shipping.cost === 0 ? 'GRATIS' : money(o.shipping.cost)}</span>}
              </p>
              {!o.shipping.pickup && (
                <>
                  {(o.shipping.city || o.shipping.province) && (
                    <p className="text-mute">{[o.shipping.city, o.shipping.province, o.shipping.zip].filter(Boolean).join(', ')}</p>
                  )}
                  {o.shipping.address && <p className="text-mute">{o.shipping.address}</p>}
                </>
              )}
              {o.customer.dni && <p className="text-mute">DNI {o.customer.dni}</p>}
              {o.shipping.tracking && (
                <p className="mt-1">
                  Seguimiento: <span className="font-mono text-[13px]">{o.shipping.tracking}</span>
                </p>
              )}
            </div>
          )}

          {o.note && <p className="mt-4 bg-paper px-4 py-3 font-grotesk text-[14px] italic">“{o.note}”</p>}
        </div>

        {/* prendas */}
        <div>
          <ul className="divide-y divide-line">
            {o.items.map((i, k) => (
              <li key={k} className="flex items-center gap-3 py-2">
                <span className="h-11 w-9 shrink-0 overflow-hidden bg-sand">{i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0 flex-1 font-grotesk text-[14px]">
                  <strong className="font-semibold">{i.qty} ×</strong> {i.name} <span className="text-mute">· {i.variant} · {i.size}</span>
                </span>
                <span className="font-grotesk text-[14px] tabular-nums">{money(i.unitPrice * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-line pt-3 font-grotesk text-[13px]">
            <Row label="Subtotal" value={money(o.subtotal)} />
            {discount > 0 && <Row label={`Descuento ${Math.round(o.discountPct * 100)}% (${PAYMENT_LABEL[o.paymentMethod].toLowerCase()})`} value={`− ${money(discount)}`} />}
            {o.extraDiscount > 0 && <Row label="Descuento manual" value={`− ${money(o.extraDiscount)}`} />}
            {!o.shipping.pickup && o.shipping.methodLabel && <Row label="Envío" value={o.shipping.cost ? money(o.shipping.cost) : 'Gratis'} />}
            <Row label="Total" value={money(o.total)} strong />
          </dl>
        </div>
      </div>

      {/* acciones */}
      <footer className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 md:px-6">
        {o.status === 'esperando_pago' && (
          <>
            {o.paymentMethod === 'a_definir' ? (
              <select
                disabled={pending}
                defaultValue=""
                onChange={(e) => e.target.value && exec(() => setOrderPayment(o.id, e.target.value as PaymentMethodId), 'Medio de pago guardado')}
                className="border border-coal/25 bg-white px-3 py-3 font-mono text-[11px] uppercase tracking-[0.12em]"
              >
                <option value="">¿Cómo paga?</option>
                {(['transferencia', 'efectivo', 'mercadopago', 'tarjeta'] as PaymentMethodId[]).map((p) => (
                  <option key={p} value={p}>{PAYMENT_LABEL[p]}</option>
                ))}
              </select>
            ) : null}
            <button disabled={pending} onClick={() => go('pagado', 'Marcado como pagado · stock descontado')} className={btn.outline}>Marcar pagado</button>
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
            <div className="absolute left-0 z-20 mt-2 w-60 border border-line bg-white shadow-lg">
              {templates.map((t) => (
                <a key={t.label} href={waTo(o.customer.phone, t.text)} target="_blank" rel="noopener noreferrer" className="block px-4 py-2.5 font-grotesk text-[14px] hover:bg-paper">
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
          <summary className="cursor-pointer text-right font-mono text-[11px] uppercase tracking-[0.14em] text-mute hover:text-coal">
            Notas e historial{o.internalNote ? ' •' : ''}
          </summary>
          <div className="mt-3 w-full space-y-3 md:w-[420px]">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Nota interna (solo la ves vos)" className={`${inputCls} text-[14px]`} />
            {note !== o.internalNote && (
              <button disabled={pending} onClick={() => exec(() => saveOrderNote(o.id, note), 'Nota guardada')} className={btn.small}>Guardar nota</button>
            )}
            <ul className="max-h-48 space-y-1 overflow-y-auto font-grotesk text-[12px] text-mute">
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

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cls('flex justify-between gap-4', strong ? 'pt-1 text-[15px] font-semibold' : 'text-mute')}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
