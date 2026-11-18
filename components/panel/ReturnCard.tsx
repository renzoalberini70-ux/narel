'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ORDER_STATUS_LABEL, RETURN_STATUS_LABEL, type OrderStatus, type ReturnRequest, type ReturnStatus } from '@/lib/store-types';
import { saveReturnNote, setReturnStatus } from '@/app/panel/actions';
import { useAction } from './client';
import { Pill, btn, inputCls } from './ui';
import { fmtDate, fmtDateTime, money, waTo } from './format';
import { returnTone } from './orders/status';

type OrderSummary = { id: string; code: string; total: number; createdAt: string; status: OrderStatus; items: string[] };

export function ReturnCard({ request: r, order }: { request: ReturnRequest; order?: OrderSummary }) {
  const { pending, exec } = useAction();
  const [note, setNote] = useState(r.internalNote);
  const days = Math.floor((Date.now() - new Date(r.createdAt).getTime()) / 864e5);
  const purchaseDays = r.purchaseDate ? Math.floor((new Date(r.createdAt).getTime() - new Date(`${r.purchaseDate}T12:00:00-03:00`).getTime()) / 864e5) : null;
  const go = (s: ReturnStatus) => exec(() => setReturnStatus(r.id, s), `Solicitud ${RETURN_STATUS_LABEL[s].toLowerCase()}`);
  const first = r.name.split(' ')[0];
  const msg = `¡Hola ${first}! Recibimos tu solicitud de arrepentimiento #${r.code}${r.orderCode ? ` del pedido #${r.orderCode}` : ''}. Te escribimos para coordinar la devolución.`;

  return (
    <article className="border border-line bg-white">
      <header className="flex flex-wrap items-center gap-3 px-5 pt-5 md:px-6">
        <span className="font-mono text-[15px] font-medium">#{r.code}</span>
        <Pill tone={returnTone(r.status)}>{RETURN_STATUS_LABEL[r.status]}</Pill>
        <span className="font-mono text-[12px] text-mute">{fmtDateTime(r.createdAt)}</span>
        {r.status === 'pendiente' && days >= 1 && <Pill tone="red">hace {days} día{days === 1 ? '' : 's'} sin responder</Pill>}
      </header>

      <div className="grid gap-6 px-5 py-5 md:px-6 lg:grid-cols-2">
        <div className="font-grotesk text-[14px]">
          <p className="text-[17px] font-semibold">{r.name}</p>
          <p>
            <a href={waTo(r.phone, msg)} target="_blank" rel="noopener noreferrer" className="underline decoration-coal/30 underline-offset-4">{r.phone} · WhatsApp ↗</a>
          </p>
          <p className="text-mute"><a href={`mailto:${r.email}?subject=${encodeURIComponent(`Solicitud de arrepentimiento #${r.code}`)}&body=${encodeURIComponent(msg)}`} className="hover:underline">{r.email}</a></p>
          <p className="text-mute">DNI {r.dni}</p>
          {r.reason && <p className="mt-3 bg-paper px-4 py-3 italic">“{r.reason}”</p>}
        </div>
        <div className="font-grotesk text-[14px]">
          <p><span className="text-mute">Pedido:</span> {r.orderCode ? <span className="font-mono">{r.orderCode}</span> : '—'}</p>
          <p>
            <span className="text-mute">Fecha de compra:</span> {r.purchaseDate ? fmtDate(`${r.purchaseDate}T12:00:00-03:00`) : '—'}
            {purchaseDays != null && (
              <span className={purchaseDays > 10 ? 'ml-2 text-red-700' : 'ml-2 text-emerald-800'}>
                ({purchaseDays} días antes del pedido{purchaseDays > 10 ? ' · revisá la fecha de entrega' : ' · dentro del plazo'})
              </span>
            )}
          </p>
          {order ? (
            <div className="mt-3 border-l-2 border-line pl-4">
              <p className="font-semibold">
                <Link href={`/panel/pedidos?q=${order.code}`} className="underline">Pedido {order.code}</Link> · {money(order.total)} · {ORDER_STATUS_LABEL[order.status]}
              </p>
              <p className="text-mute">{fmtDateTime(order.createdAt)}</p>
              <ul className="mt-1 text-mute">{order.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ) : r.orderCode ? (
            <p className="mt-2 text-amber-800">No hay un pedido con ese código en el panel (puede ser una venta en el local).</p>
          ) : null}
        </div>
      </div>

      <footer className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 md:px-6">
        {r.status === 'pendiente' && <button disabled={pending} onClick={() => go('en_proceso')} className={btn.primary}>Tomar · en proceso</button>}
        {(r.status === 'pendiente' || r.status === 'en_proceso') && (
          <>
            <button disabled={pending} onClick={() => go('resuelto')} className={btn.outline}>Resuelto (devuelto y reintegrado)</button>
            <button disabled={pending} onClick={() => confirm('¿Rechazar la solicitud? Explicale el motivo al cliente.') && go('rechazado')} className={btn.danger}>Rechazar</button>
          </>
        )}
        {(r.status === 'resuelto' || r.status === 'rechazado') && <button disabled={pending} onClick={() => go('en_proceso')} className={btn.link}>Reabrir</button>}
        {order && r.status !== 'resuelto' && (
          <span className="font-grotesk text-[12px] text-mute">Si devuelve la prenda, cancelá el pedido para que vuelva el stock.</span>
        )}
        <details className="ml-auto w-full md:w-auto">
          <summary className="cursor-pointer text-right font-mono text-[11px] uppercase tracking-[0.14em] text-mute hover:text-coal">Notas e historial{r.internalNote ? ' •' : ''}</summary>
          <div className="mt-3 w-full space-y-3 md:w-[420px]">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Nota interna" className={`${inputCls} text-[14px]`} />
            {note !== r.internalNote && <button disabled={pending} onClick={() => exec(() => saveReturnNote(r.id, note), 'Nota guardada')} className={btn.small}>Guardar nota</button>}
            <ul className="space-y-1 font-grotesk text-[12px] text-mute">
              {r.history.map((h, i) => <li key={i}><span className="font-mono">{fmtDateTime(h.at)}</span> — {h.text}</li>)}
            </ul>
          </div>
        </details>
      </footer>
    </article>
  );
}
