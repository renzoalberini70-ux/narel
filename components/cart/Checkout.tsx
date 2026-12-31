'use client';

import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCart } from '@/lib/cart';
import { discountLabel, formatARS } from '@/lib/catalog';
import { charge, isCashMethod, methodPct, priceKind } from '@/lib/combos';
import { useStore } from '@/lib/store-context';
import { fetchQuote, isValidCp, normalizeCp, savedCp } from '@/lib/shipping-quote';
import { RedNotice, StockWarning } from '@/components/ui/StockWarning';
import { COURIER_PRICE_TEXT, isCourier } from '@/lib/courier';
import { depositOf, hasDeposit, PICKUP_NOTICE } from '@/lib/deposit';
import { isBoxy } from '@/lib/models';
import type { PaymentMethodId, ShippingQuote } from '@/lib/store-types';

/**
 * CHECKOUT del carrito: datos del cliente, envío y medio de pago.
 * La base registra el pedido (precios, descuento y envío los calcula ella) y el cliente sigue:
 *  - crédito / débito / Mercado Pago / efectivo (Pago Fácil, Rapipago) → checkout de Mercado Pago
 *  - transferencia → /pedido/<código> con el alias / CBU y para subir el comprobante
 * Si falla (ej. un talle se agotó), el cliente lo ve acá. WhatsApp queda solo para consultas.
 */

type PayId = Exclude<PaymentMethodId, 'a_definir' | 'tarjeta'>;
type Form = {
  name: string;
  phone: string;
  email: string;
  dni: string;
  paymentMethod: PayId | '';
  methodId: string;
  address: string;
  city: string;
  province: string;
  zip: string;
  note: string;
};
const SAVED_KEY = 'narel-checkout-v1';
const EMPTY: Form = { name: '', phone: '', email: '', dni: '', paymentMethod: '', methodId: '', address: '', city: '', province: '', zip: '', note: '' };
const PAYS: PayId[] = ['transferencia', 'efectivo', 'debito', 'credito', 'mercadopago'];
/** Se cobran con Mercado Pago (necesitan el pago online configurado). */
const ONLINE: PayId[] = ['efectivo', 'credito', 'debito', 'mercadopago'];

const PAY_INFO: Record<PayId, { title: string; text: string }> = {
  transferencia: { title: 'Transferencia bancaria', text: 'Al confirmar te mostramos el alias / CBU' },
  efectivo: { title: 'Efectivo · Pago Fácil / Rapipago', text: 'Te damos un cupón para pagar en cualquier sucursal' },
  credito: { title: 'Tarjeta de crédito', text: 'Visa, Mastercard, Amex, Naranja, Cabal y todas las demás' },
  debito: { title: 'Tarjeta de débito', text: 'Visa Débito, Maestro, Cabal Débito y todas las demás' },
  mercadopago: { title: 'Mercado Pago', text: 'Dinero en cuenta, tarjetas guardadas o Cuotas sin tarjeta' },
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newOrderCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/**
 * Manda el pedido y reintenta si el servidor no respondió. Es seguro: el pedido lleva su código,
 * y con el mismo código la base devuelve el que ya existe en vez de crear otro.
 */
async function postOrder(init: RequestInit) {
  for (let i = 0; ; i++) {
    const res = await fetch('/api/pedidos', init).catch(() => null);
    if (res && res.status < 500) return res;
    if (i === 3) throw new Error('No pudimos registrar el pedido. Probá de nuevo en un momento.');
    await new Promise((r) => setTimeout(r, 700 * (i + 1)));
  }
}

export function Checkout({ code, onBack, onDone }: { code: string; onBack: () => void; onDone: (next: string, external: boolean) => void }) {
  const { lines, quote: cart, clear } = useCart();
  const hasPromo = cart.applied.length > 0 || cart.fixedList > 0;
  const { settings, wa } = useStore();
  const [f, setF] = useState<Form>(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  // datos de la compra anterior (solo en este navegador)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null');
      if (saved && typeof saved === 'object') setF((x) => ({ ...x, ...saved, paymentMethod: PAYS.includes(saved.paymentMethod) ? saved.paymentMethod : '', note: '' }));
      const cp = savedCp();
      if (cp && !saved?.zip) setF((x) => ({ ...x, zip: cp }));
    } catch {}
  }, []);

  // cotización del envío según el código postal (la misma cuenta que hace la base al cobrar)
  const [quote, setQuote] = useState<Extract<ShippingQuote, { ok: true }> | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoting, setQuoting] = useState(false);
  const autoProvince = useRef('');
  useEffect(() => {
    if (!isValidCp(f.zip)) {
      setQuote(null);
      setQuoteError('');
      return;
    }
    let alive = true;
    setQuoting(true);
    fetchQuote(f.zip)
      .then((q) => {
        if (!alive) return;
        setQuote(q);
        setQuoteError('');
        // provincia sugerida (si no la escribió a mano)
        setF((x) => {
          if (x.province.trim() && x.province !== autoProvince.current) return x; // la escribió a mano
          // códigos compartidos entre dos provincias ("Neuquén / Río Negro"): que la complete el cliente
          const next = q.province.includes('/') ? '' : q.province;
          autoProvince.current = next;
          return { ...x, province: next };
        });
      })
      .catch((e) => alive && (setQuote(null), setQuoteError((e as Error).message)))
      .finally(() => alive && setQuoting(false));
    return () => {
      alive = false;
    };
  }, [f.zip]);

  const set = (patch: Partial<Form>) => {
    setError('');
    setF((x) => ({ ...x, ...patch }));
  };

  // envíos que llegan al código postal (con su precio) + retiro en el local
  const methods = useMemo(
    () => [
      ...(quote?.methods.map((m) => ({ ...m, pickup: false })) ?? []),
      ...settings.shippingMethods.filter((m) => m.pickup).map((m) => ({ id: m.id, label: m.label, price: 0, pickup: true })),
    ],
    [quote, settings.shippingMethods],
  );
  const method = methods.find((m) => m.id === f.methodId);
  const needsAddress = !!method && !method.pickup;
  // retiro en el local: por transferencia se seña; con los demás medios se paga el total
  const pickup = !!method?.pickup;
  const deposit = !!f.paymentMethod && hasDeposit(pickup, f.paymentMethod);
  // si cambia el código postal y el envío elegido ya no llega, se deselecciona
  useEffect(() => {
    if (f.methodId && !methods.some((m) => m.id === f.methodId) && !quoting) setF((x) => ({ ...x, methodId: '' }));
  }, [methods, f.methodId, quoting]);

  // mismo cálculo que la base (create_web_order): es solo la vista previa
  const totalWith = useCallback(
    (pay: PayId | '') => {
      const c = charge(cart, pay, methodPct(pay, settings.transferDiscount));
      const free = !!method && !method.pickup && c.products >= settings.freeShippingFrom;
      const shipping = !method || method.pickup || free ? 0 : method.price;
      return { ...c, shipping, free, total: Math.max(0, c.products + shipping) };
    },
    [cart, method, settings.transferDiscount, settings.freeShippingFrom],
  );
  // sin medio de pago elegido, lo que está en promo se muestra a su precio promocional
  const preview = totalWith(f.paymentMethod);
  const listPrice = hasPromo && priceKind(f.paymentMethod) !== 'cash';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (f.name.trim().length < 2) return setError('Ingresá tu nombre');
    if (!/^[0-9+() -]{8,25}$/.test(f.phone.trim())) return setError('Ingresá un teléfono válido (con característica)');
    if (!f.paymentMethod) return setError('Elegí cómo vas a pagar');
    if (!method) return setError('Elegí cómo te llega el pedido');
    if (needsAddress && !quote) return setError('Ingresá tu código postal para calcular el envío');
    if (needsAddress && (!f.address.trim() || !f.city.trim() || !f.province.trim())) return setError('Completá dirección, ciudad y provincia');
    if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setError('Revisá el email');

    setSending(true);
    try {
      const res = await postOrder({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          items: lines.map((l) => ({ productId: l.productId, size: l.size, qty: l.qty })),
          customer: {
            name: f.name,
            phone: f.phone,
            email: f.email,
            dni: f.dni,
            paymentMethod: f.paymentMethod,
            shipping: { methodId: f.methodId, address: f.address, city: f.city, province: f.province, zip: normalizeCp(f.zip) },
            note: f.note,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.order || !data.next) throw new Error(data.error || 'No pudimos registrar el pedido. Probá de nuevo en un momento.');

      try {
        const { note: _n, ...keep } = f;
        localStorage.setItem(SAVED_KEY, JSON.stringify(keep));
      } catch {}

      clear();
      onDone(String(data.next), !!data.external);
      // si sale a Mercado Pago el botón queda en "Redirigiendo…" hasta que cambia la página
      if (!data.external) setSending(false);
    } catch (err) {
      setError((err as Error).message);
      setSending(false);
    }
  };

  const online = !!f.paymentMethod && ONLINE.includes(f.paymentMethod);

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
        <button type="button" onClick={onBack} className="font-grotesk text-[11px] uppercase tracking-[0.16em] text-silver-400 hover:text-bone">
          ← Volver al carrito
        </button>

        <Group title="Tus datos">
          <Input label="Nombre y apellido" value={f.name} onChange={(v) => set({ name: v })} autoComplete="name" required />
          <Input label="Teléfono" value={f.phone} onChange={(v) => set({ phone: v })} autoComplete="tel" inputMode="tel" placeholder="342 555-1234" required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email (para el comprobante)" value={f.email} onChange={(v) => set({ email: v })} autoComplete="email" inputMode="email" />
            <Input label="DNI (opcional)" value={f.dni} onChange={(v) => set({ dni: v })} inputMode="numeric" />
          </div>
        </Group>

        <Group title="¿Cómo te llega?">
          <Input label="Código postal" value={f.zip} onChange={(v) => set({ zip: normalizeCp(v) })} autoComplete="postal-code" inputMode="numeric" placeholder="Ej: 3000" maxLength={8} />
          <p className="-mt-1 font-grotesk text-[11px] text-silver-500">
            {quoting
              ? 'Calculando envío…'
              : quoteError
                ? <span className="text-red-300">{quoteError}</span>
                : quote
                  ? `Envíos a ${quote.province}`
                  : <>Ingresalo para ver las opciones y el costo de envío · <a href="https://www.correoargentino.com.ar/formularios/cpa" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-bone">No sé mi código postal</a></>}
          </p>
          <div className="grid gap-2">
            {methods.map((m) => (
              <Choice key={m.id} name="envio" checked={f.methodId === m.id} onChange={() => set({ methodId: m.id })}>
                <span>{m.label}</span>
                <span className="text-silver-400">{m.pickup ? 'Sin costo' : isCourier(m.label) ? COURIER_PRICE_TEXT : preview.free && f.methodId === m.id ? 'Gratis' : m.price ? formatARS(m.price) : 'A cotizar'}</span>
              </Choice>
            ))}
          </div>
          {pickup && <RedNotice title={PICKUP_NOTICE}>Si señás, el resto lo abonás al retirar. Con los demás medios se paga el total.</RedNotice>}
          {method && isCourier(method.label) && (
            <p className="mt-3 border border-silver-700 px-3 py-3 font-grotesk text-sm text-bone">
              El envío por cadete se coordina por WhatsApp: costo y horario.{' '}
              <a href={wa('¡Hola Narel! Quiero coordinar un envío por cadete.')} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                Escribinos
              </a>
            </p>
          )}
          {needsAddress && (
            <div className="mt-3 space-y-3">
              <Input label="Dirección" value={f.address} onChange={(v) => set({ address: v })} autoComplete="street-address" required />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Ciudad" value={f.city} onChange={(v) => set({ city: v })} autoComplete="address-level2" required />
                <Input label="Provincia" value={f.province} onChange={(v) => set({ province: v })} autoComplete="address-level1" required />
              </div>
            </div>
          )}
        </Group>

        <Group title="¿Cómo pagás?">
          {lines.some((l) => isBoxy(l.product.name)) && <StockWarning />}
          <div className="grid gap-2">
            {PAYS.map((p) => {
              // todos los medios quedan disponibles: sin credenciales de Mercado Pago el pedido se registra igual
              // y el local coordina el pago (lo avisa la página del pedido)
              return (
                <Choice key={p} name="pago" checked={f.paymentMethod === p} onChange={() => set({ paymentMethod: p })}>
                  <span className="min-w-0">
                    <span className="block">{PAY_INFO[p].title}</span>
                    <span className="mt-0.5 block normal-case tracking-normal text-silver-500">{PAY_INFO[p].text}</span>
                  </span>
                  <span className={`shrink-0 text-right ${isCashMethod(p) ? 'font-bold text-bone' : 'text-silver-400'}`}>
                    {/* cada opción con su total final, envío incluido si ya lo eligió */}
                    <span className="block tabular-nums">{formatARS(totalWith(p).total)}</span>
                    <span className="mt-0.5 block text-[10px] font-normal text-silver-500">
                      {hasPromo
                        ? isCashMethod(p) ? 'Precio promocional' : 'Precio de lista'
                        : isCashMethod(p)
                          ? discountLabel(settings.transferDiscount)
                          : p !== 'debito' && settings.maxInstallments > 1
                            ? `Hasta ${settings.maxInstallments} cuotas`
                            : 'Precio de lista'}
                    </span>
                  </span>
                </Choice>
              );
            })}
          </div>
          {listPrice && (
            <p role="status" className="border border-silver-700 bg-graphite px-3 py-2.5 font-grotesk text-xs leading-relaxed text-silver-200">
              El precio promocional es solo para efectivo o transferencia. Con {f.paymentMethod === 'mercadopago' ? 'Mercado Pago' : 'tarjeta'} se aplica el precio de lista:{' '}
              <strong className="tabular-nums text-bone">{formatARS(preview.promo)}</strong>
            </p>
          )}
        </Group>

        <Group title="Nota (opcional)">
          <textarea
            value={f.note}
            onChange={(e) => set({ note: e.target.value.slice(0, 500) })}
            rows={2}
            placeholder="Horario para recibir, aclaraciones…"
            className="w-full resize-none border border-silver-700 bg-void px-3 py-2.5 font-grotesk text-sm text-bone placeholder:text-silver-600 focus:border-bone focus:outline-none"
          />
        </Group>
      </div>

      <footer className="space-y-2 border-t border-silver-800 px-5 py-5">
        {hasPromo && <Row label={listPrice ? 'Precio de lista' : 'Precio promocional'} value={formatARS(preview.promo)} />}
        {(!hasPromo || preview.rest > 0) && <Row label={hasPromo ? 'Otras prendas' : 'Subtotal'} value={formatARS(preview.rest)} />}
        {preview.discount > 0 && <Row label={`Descuento ${discountLabel(settings.transferDiscount)}`} value={`−${formatARS(preview.discount)}`} />}
        {method && <Row label={method.label} value={method.pickup ? 'Sin costo' : isCourier(method.label) ? COURIER_PRICE_TEXT : preview.free ? 'Gratis' : preview.shipping ? formatARS(preview.shipping) : 'A cotizar'} />}
        <div className="flex items-baseline justify-between pt-1">
          <span className="font-grotesk text-label font-bold uppercase">Total</span>
          <span className="text-chrome font-sync text-xl font-bold tabular-nums">{formatARS(preview.total)}</span>
        </div>
        {deposit && (
          <div className="space-y-1">
            <Row label="Seña mínima (20%) o el total" value={formatARS(depositOf(preview.total))} accent />
            <Row label="Resto al retirar si señás" value={formatARS(preview.total - depositOf(preview.total))} />
          </div>
        )}
        {error && (
          <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="border border-red-400/40 bg-red-500/10 px-3 py-2 font-grotesk text-xs text-red-200">
            {error}
          </motion.p>
        )}
        <button
          type="submit"
          disabled={sending}
          className="mt-2 flex w-full items-center justify-center gap-3 rounded-pill bg-bone py-4 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
        >
          {sending ? (online ? 'Redirigiendo a Mercado Pago…' : 'Registrando pedido…') : online ? 'Ir a pagar' : 'Confirmar pedido'}
          {!sending && <span aria-hidden>→</span>}
        </button>
        <p className="flex items-center justify-center gap-1.5 text-center font-grotesk text-[10px] uppercase tracking-[0.14em] text-silver-600">
          {online ? (
            <>
              <LockIcon className="h-3 w-3" /> Pago seguro con Mercado Pago · no guardamos datos de tarjetas
            </>
          ) : f.paymentMethod === 'transferencia' ? (
            'Al confirmar te mostramos los datos para transferir'
          ) : (
            'Elegí cómo pagar para continuar'
          )}
        </p>
      </footer>
    </form>
  );
}

// ── piezas del formulario ───────────────────────────────────

function LockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="1.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 font-grotesk text-micro uppercase text-silver-500">{title}</legend>
      <div className="space-y-3">{children}</div>
    </fieldset>
  );
}

function Input({
  label,
  value,
  onChange,
  ...rest
}: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-grotesk text-[10px] uppercase tracking-[0.14em] text-silver-400">{label}</span>
      <input
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-silver-700 bg-void px-3 py-2.5 font-grotesk text-sm text-bone placeholder:text-silver-600 focus:border-bone focus:outline-none"
      />
    </label>
  );
}

function Choice({
  name,
  checked,
  disabled,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`flex items-center justify-between gap-3 border px-3 py-3 font-grotesk text-sm transition-colors ${
        disabled
          ? 'cursor-not-allowed border-silver-900 text-silver-600'
          : checked
            ? 'cursor-pointer border-bone bg-graphite text-bone'
            : 'cursor-pointer border-silver-800 text-silver-300 hover:border-silver-500'
      }`}
    >
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onChange} className="sr-only" />
      <span aria-hidden className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${checked ? 'border-bone' : 'border-silver-600'}`}>
        {checked && <span className="h-2 w-2 rounded-full bg-bone" />}
      </span>
      <span className="flex flex-1 items-center justify-between gap-3 text-xs uppercase tracking-[0.08em]">{children}</span>
    </label>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 font-grotesk text-sm ${accent ? 'font-bold text-red-500' : 'text-silver-300'}`}>
      <span className="uppercase tracking-[0.1em]">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
