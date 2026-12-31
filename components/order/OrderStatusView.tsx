'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { formatARS } from '@/lib/catalog';
import { priceKind } from '@/lib/combos';
import { useStore } from '@/lib/store-context';
import { createClient } from '@/lib/supabase/client';
import { StockWarning } from '@/components/ui/StockWarning';
import { COURIER_PRICE_TEXT, isCourier } from '@/lib/courier';
import { depositOf, hasDeposit, PICKUP_NOTICE } from '@/lib/deposit';
import { isBoxy } from '@/lib/models';
import { EASE_SILK } from '@/lib/motion';
import type { OrderStatus, PaymentMethodId } from '@/lib/store-types';

export type WebOrder = {
  code: string;
  status: OrderStatus;
  paymentMethod: PaymentMethodId;
  createdAt: string;
  paidAt: string | null;
  firstName: string;
  subtotal: number;
  discount: number;
  /** Prendas en promo (combos y precio fijo): la suma de sus precios y lo que se cobra por ellas. */
  comboList?: number;
  comboPrice?: number;
  shippingCost: number;
  shippingLabel: string;
  pickup: boolean;
  tracking: string;
  total: number;
  transferInfo: string;
  receipt: boolean;
  payment: { status: string; statusDetail: string; method: string; type: string; installments: number; ticketUrl: string } | null;
  items: { name: string; variant: string; image: string | null; size: string; qty: number; unitPrice: number }[];
};

const PAY_TITLE: Record<PaymentMethodId, string> = {
  a_definir: 'A definir',
  transferencia: 'Transferencia bancaria',
  efectivo: 'Efectivo · Pago Fácil / Rapipago',
  tarjeta: 'Tarjeta de crédito o débito',
  credito: 'Tarjeta de crédito',
  debito: 'Tarjeta de débito',
  mercadopago: 'Mercado Pago',
};

const REVIEW = ['pending', 'in_process', 'authorized'];
const FAILED = ['rejected', 'cancelled'];

/** Estado del pedido para el cliente: pago, datos de transferencia, comprobante y seguimiento. */
export function OrderStatusView({ order: o, linkError, online }: { order: WebOrder; linkError: boolean; online: boolean }) {
  const router = useRouter();
  const { wa } = useStore();
  const waiting = o.status === 'esperando_pago';
  const gateway = o.paymentMethod !== 'transferencia' && o.paymentMethod !== 'a_definir';
  const pay = o.payment;
  const combo = (o.comboList ?? 0) > 0;
  const ticket = waiting && pay?.status === 'pending' && !!pay.ticketUrl;
  const reviewing = waiting && !!pay && REVIEW.includes(pay.status) && !ticket;

  // pago en revisión: se vuelve a consultar solo un rato (Mercado Pago suele resolver en segundos)
  useEffect(() => {
    if (!reviewing) return;
    let n = 0;
    const t = setInterval(() => (++n > 15 ? clearInterval(t) : router.refresh()), 8000);
    return () => clearInterval(t);
  }, [reviewing, router]);

  return (
    <section className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <p className="font-grotesk text-micro uppercase text-silver-500">Pedido #{o.code}</p>
      <h1 className="text-chrome mt-3 font-brand uppercase text-5xl md:text-7xl">
        {/* la fuente de los títulos no tiene vocales con tilde: "Lucía" → "Lucia" */}
        {waiting ? (o.firstName ? `¡Gracias, ${o.firstName.normalize('NFD').replace(/[̀-ͯ]/g, '')}!` : '¡Gracias!') : o.status === 'cancelado' ? 'Cancelado' : '¡Pago recibido!'}
      </h1>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE_SILK }} className="mt-10 space-y-6">
        {(waiting || o.status === 'pagado') && o.items.some((i) => isBoxy(i.name)) && <StockWarning />}

        {/* ── estado / próximo paso ── */}
        {o.status === 'cancelado' ? (
          <Panel>
            <p className="font-grotesk text-sm text-silver-300">Este pedido fue cancelado. Si tenés dudas, escribinos.</p>
          </Panel>
        ) : !waiting ? (
          <Paid order={o} />
        ) : o.paymentMethod === 'transferencia' ? (
          <Transfer order={o} onUploaded={() => router.refresh()} />
        ) : gateway ? (
          <Panel>
            {linkError && !pay && <Alert>No pudimos abrir Mercado Pago. Tu pedido quedó guardado: probá de nuevo con el botón.</Alert>}
            {ticket ? (
              <>
                <Kicker>Falta pagar el cupón</Kicker>
                <p className="mt-2 font-grotesk text-sm text-silver-300">
                  Pagá <strong className="text-bone">{formatARS(o.total)}</strong> en cualquier Pago Fácil o Rapipago con el cupón. Cuando se acredite (puede
                  tardar hasta 2 días hábiles) el pedido se confirma solo y te lo preparamos.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a href={pay!.ticketUrl} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                    Ver / imprimir cupón ↗
                  </a>
                  {online && <PayButton code={o.code} variant="link" label="Pagar con otro medio" />}
                </div>
              </>
            ) : reviewing ? (
              <>
                <Kicker>Pago en revisión</Kicker>
                <p className="mt-2 flex items-center gap-3 font-grotesk text-sm text-silver-300">
                  <Spinner /> Mercado Pago está revisando el pago. Esta página se actualiza sola.
                </p>
              </>
            ) : (
              <>
                <Kicker>{pay && FAILED.includes(pay.status) ? 'El pago no se aprobó' : 'Falta completar el pago'}</Kicker>
                <p className="mt-2 font-grotesk text-sm text-silver-300">
                  {pay && FAILED.includes(pay.status)
                    ? `${rejectReason(pay.statusDetail)} Podés intentar de nuevo con la misma u otra tarjeta, o con otro medio.`
                    : 'Tu pedido está reservado. Completá el pago con Mercado Pago para confirmarlo.'}
                </p>
                <div className="mt-5">
                  {online ? <PayButton code={o.code} label={`Pagar ${formatARS(o.total)}`} /> : <p className="font-grotesk text-xs text-silver-500">El pago online no está disponible ahora. Escribinos y lo resolvemos.</p>}
                </div>
              </>
            )}
          </Panel>
        ) : null}

        {/* ── resumen ── */}
        <Panel>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Kicker>Tu compra</Kicker>
            <span className="font-grotesk text-micro uppercase text-silver-500">{PAY_TITLE[o.paymentMethod]}</span>
          </div>
          <ul className="mt-4 divide-y divide-silver-900">
            {o.items.map((i, k) => (
              <li key={k} className="flex items-center gap-4 py-3">
                <span className="h-16 w-12 shrink-0 overflow-hidden rounded-media bg-graphite">{i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0 flex-1 font-grotesk text-sm">
                  <span className="block uppercase tracking-[0.06em] text-bone">{i.name}</span>
                  <span className="block text-micro uppercase text-silver-500">
                    {i.variant && `${i.variant} · `}{i.size} · {i.qty} {i.qty === 1 ? 'unidad' : 'unidades'}
                  </span>
                </span>
                {/* con combo se cobra el conjunto, no prenda por prenda */}
                {!combo && <span className="font-grotesk text-sm tabular-nums text-silver-300">{formatARS(i.unitPrice * i.qty)}</span>}
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 border-t border-silver-900 pt-4 font-grotesk text-sm text-silver-400">
            {combo && <Row label={priceKind(o.paymentMethod) === 'cash' ? 'Precio promocional' : 'Precio de lista'} value={formatARS(o.comboPrice ?? 0)} />}
            {o.subtotal > (o.comboList ?? 0) && <Row label={combo ? 'Otras prendas' : 'Subtotal'} value={formatARS(o.subtotal - (o.comboList ?? 0))} />}
            {o.discount > 0 && <Row label="Descuento" value={`−${formatARS(o.discount)}`} />}
            <Row label={o.shippingLabel || 'Envío'} value={o.pickup ? 'Sin costo' : isCourier(o.shippingLabel) ? COURIER_PRICE_TEXT : o.shippingCost ? formatARS(o.shippingCost) : 'Gratis'} />
            <div className="flex items-baseline justify-between pt-2">
              <dt className="font-grotesk text-label font-bold uppercase text-bone">Total</dt>
              <dd className="text-chrome font-sync text-xl font-bold tabular-nums">{formatARS(o.total)}</dd>
            </div>
          </dl>
          {isCourier(o.shippingLabel) && (
            <a
              href={wa(`¡Hola Narel! Quiero coordinar el cadete de mi pedido #${o.code}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 block rounded-pill border border-silver-700 py-3 text-center font-grotesk text-label uppercase text-bone hover:border-bone"
            >
              Coordinar el cadete por WhatsApp
            </a>
          )}
        </Panel>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 font-grotesk text-micro uppercase text-silver-500">
          <span>Guardá este link para ver cómo va tu pedido</span>
          <span className="flex gap-6">
            <a href={wa(`¡Hola Narel! Tengo una consulta sobre mi pedido #${o.code}.`)} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-bone hover:underline">
              ¿Dudas? Escribinos
            </a>
            <Link href="/" className="underline-offset-4 hover:text-bone hover:underline">Seguir viendo</Link>
          </span>
        </div>
      </motion.div>
    </section>
  );
}

// ── pagado: seguimiento ─────────────────────────────────────

function Paid({ order: o }: { order: WebOrder }) {
  const steps = o.pickup
    ? [
        { id: 'pagado', label: 'Pago acreditado' },
        { id: 'preparando', label: 'Preparando tu pedido' },
        { id: 'entregado', label: 'Retirado en el local' },
      ]
    : [
        { id: 'pagado', label: 'Pago acreditado' },
        { id: 'despachado', label: `Despachado${o.shippingLabel ? ` por ${o.shippingLabel}` : ''}` },
        { id: 'entregado', label: 'Entregado' },
      ];
  const reached = o.status === 'entregado' ? 3 : o.status === 'despachado' ? 2 : o.pickup ? 2 : 1;
  return (
    <Panel>
      <ol className="space-y-4">
        {steps.map((s, i) => {
          const done = i < reached;
          return (
            <li key={s.id} className="flex items-center gap-4">
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border font-grotesk text-xs ${done ? 'border-bone bg-bone text-void' : 'border-silver-700 text-silver-600'}`}
              >
                {done ? '✓' : i + 1}
              </span>
              <span className={`font-grotesk text-sm uppercase tracking-[0.08em] ${done ? 'text-bone' : 'text-silver-500'}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>
      {o.tracking && (
        <p className="mt-5 border-t border-silver-900 pt-4 font-grotesk text-sm text-silver-300">
          Código de seguimiento: <span className="font-mono text-bone">{o.tracking}</span>
        </p>
      )}
      {o.pickup && o.status === 'pagado' && <p className="mt-5 font-grotesk text-xs text-silver-500">Te avisamos cuando esté listo para retirar.{hasDeposit(o.pickup, o.paymentMethod) && ' Si abonaste la seña del 20%, el resto lo pagás al retirar.'}</p>}
    </Panel>
  );
}

// ── transferencia: datos + comprobante ──────────────────────

function Transfer({ order: o, onUploaded }: { order: WebOrder; onUploaded: () => void }) {
  const deposit = hasDeposit(o.pickup, o.paymentMethod);
  const amount = deposit ? depositOf(o.total) : o.total;
  return (
    <Panel>
      {deposit ? (
        <>
          <Kicker>Transferí la seña ({formatARS(amount)}) o el total ({formatARS(o.total)})</Kicker>
          <p className="mt-2 font-grotesk text-sm font-bold text-red-500">{PICKUP_NOTICE}</p>
          <p className="mt-2 font-grotesk text-sm text-silver-300">
            Transferí el monto que elijas y subí el comprobante acá abajo: apenas lo vemos acreditado te lo confirmamos. Si pagás el total, al retirar no abonás nada. Si solo señás, al retirar abonás el resto:{' '}
            <strong className="text-bone">{formatARS(o.total - amount)}</strong>.
          </p>
        </>
      ) : (
        <>
          <Kicker>Transferí {formatARS(o.total)}</Kicker>
          <p className="mt-2 font-grotesk text-sm text-silver-300">
            Tu pedido está reservado. Hacé la transferencia por el total y subí el comprobante acá abajo: apenas la vemos acreditada te lo confirmamos.
          </p>
        </>
      )}
      {o.transferInfo ? (
        <div className="mt-5 flex items-start justify-between gap-4 border border-silver-700 bg-graphite px-4 py-4">
          <p className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-bone">{o.transferInfo}</p>
          <CopyButton text={o.transferInfo} />
        </div>
      ) : (
        <p className="mt-5 border border-silver-800 px-4 py-3 font-grotesk text-xs text-silver-400">
          En breve te pasamos los datos para transferir. Si no los recibís, escribinos indicando el pedido #{o.code}.
        </p>
      )}
      <div className="mt-3 flex justify-between font-grotesk text-micro uppercase text-silver-500">
        <span>Monto exacto</span>
        <span className="flex items-center gap-2">
          <span className="tabular-nums text-bone">{formatARS(amount)}</span>
          <CopyButton text={String(Math.round(amount))} small />
        </span>
      </div>
      <div className="mt-6 border-t border-silver-900 pt-5">
        {o.receipt ? (
          <p className="flex items-center gap-3 font-grotesk text-sm text-silver-300">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-bone text-xs text-void">✓</span>
            Recibimos tu comprobante. Lo verificamos y confirmamos el pedido.
          </p>
        ) : (
          <ReceiptUpload code={o.code} onUploaded={onUploaded} />
        )}
      </div>
    </Panel>
  );
}

const MAX_MB = 8;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];

function ReceiptUpload({ code, onUploaded }: { code: string; onUploaded: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file: File) => {
    setError('');
    if (!TYPES.includes(file.type)) return setError('Subí una foto (JPG, PNG) o un PDF.');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`El archivo pesa más de ${MAX_MB} MB.`);
    setBusy(true);
    try {
      const ext = (file.name.split('.').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
      const path = `${code}/comprobante-${Date.now()}.${ext}`;
      const sb = createClient();
      const up = await sb.storage.from('receipts').upload(path, file, { upsert: false, contentType: file.type });
      if (up.error) throw new Error('No pudimos subir el archivo, probá de nuevo.');
      const { error: e } = await sb.rpc('attach_transfer_receipt', { p_code: code, p_path: path });
      if (e) throw new Error(e.message);
      onUploaded();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={TYPES.join(',')}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) upload(f);
        }}
      />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`${btnPrimary} disabled:cursor-wait disabled:opacity-60`}>
        {busy ? 'Subiendo…' : 'Subir comprobante'}
      </button>
      <p className="mt-2 font-grotesk text-[11px] text-silver-500">Foto o PDF, hasta {MAX_MB} MB.</p>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

// ── Mercado Pago ────────────────────────────────────────────

function PayButton({ code, label, variant = 'primary' }: { code: string; label: string; variant?: 'primary' | 'link' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/pagos/mercadopago/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || 'No pudimos abrir Mercado Pago, probá de nuevo.');
      window.location.assign(data.url);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <>
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className={
          variant === 'primary'
            ? `${btnPrimary} disabled:cursor-wait disabled:opacity-60`
            : 'font-grotesk text-label uppercase text-silver-400 underline-offset-4 hover:text-bone hover:underline disabled:opacity-60'
        }
      >
        {busy ? 'Abriendo Mercado Pago…' : `${label} →`}
      </button>
      {error && <Alert>{error}</Alert>}
    </>
  );
}

function rejectReason(detail: string) {
  if (detail.includes('insufficient_amount')) return 'La tarjeta no tenía saldo o límite suficiente.';
  if (detail.includes('bad_filled')) return 'Algún dato de la tarjeta no era correcto.';
  if (detail.includes('call_for_authorize')) return 'El banco pidió autorizar el pago: llamá a tu banco o usá otra tarjeta.';
  if (detail.includes('high_risk') || detail.includes('blacklist')) return 'Mercado Pago no aprobó el pago por seguridad.';
  if (detail.includes('duplicated')) return 'Ya había un pago igual.';
  if (detail.includes('expired')) return 'El cupón venció.';
  return 'Mercado Pago rechazó el pago.';
}

// ── piezas ──────────────────────────────────────────────────

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-pill bg-bone px-6 py-3.5 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5';

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="chrome-border relative rounded-media bg-carbon px-5 py-6 md:px-7">{children}</div>;
}

function Kicker({ children }: { children: React.ReactNode }) {
  return <h2 className="font-sync text-base font-bold uppercase text-bone">{children}</h2>;
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mb-4 mt-3 border border-red-400/40 bg-red-500/10 px-3 py-2 font-grotesk text-xs text-red-200">
      {children}
    </p>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="uppercase tracking-[0.1em]">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function Spinner() {
  return <span aria-hidden className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-silver-600 border-t-bone" />;
}

function CopyButton({ text, small }: { text: string; small?: boolean }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(text).then(() => {
        setOk(true);
        setTimeout(() => setOk(false), 1600);
      })}
      className={`shrink-0 font-grotesk uppercase text-silver-400 hover:text-bone ${small ? 'text-[10px]' : 'border border-silver-700 px-3 py-1.5 text-[10px] tracking-[0.14em]'}`}
    >
      {ok ? 'Copiado ✓' : 'Copiar'}
    </button>
  );
}
