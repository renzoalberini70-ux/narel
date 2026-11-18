'use client';

import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { useCart } from '@/lib/cart';
import { discountLabel, formatARS } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { DISCOUNTED_PAYMENTS, PAYMENT_LABEL, type PaymentMethodId } from '@/lib/store-types';

/**
 * CHECKOUT del carrito: datos del cliente, envío y medio de pago.
 * La base registra el pedido (precios, descuento y envío los calcula ella) y recién
 * ahí se abre WhatsApp con el resumen. Si falla (ej. un talle se agotó), el cliente lo ve acá.
 */

type PayId = Exclude<PaymentMethodId, 'a_definir'>;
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
type Summary = {
  code: string;
  subtotal: number;
  discount: number;
  shippingCost: number;
  freeShipping: boolean;
  total: number;
  paymentMethod: PaymentMethodId;
  shippingLabel: string;
};

const SAVED_KEY = 'narel-checkout-v1';
const EMPTY: Form = { name: '', phone: '', email: '', dni: '', paymentMethod: '', methodId: '', address: '', city: '', province: '', zip: '', note: '' };
const PAYS: PayId[] = ['transferencia', 'efectivo', 'mercadopago', 'tarjeta'];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newOrderCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function Checkout({ code, onBack, onDone }: { code: string; onBack: () => void; onDone: (waUrl: string, summary: Summary) => void }) {
  const { lines, subtotal, clear } = useCart();
  const { settings, wa } = useStore();
  const [f, setF] = useState<Form>(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  // datos de la compra anterior (solo en este navegador)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null');
      if (saved && typeof saved === 'object') setF((x) => ({ ...x, ...saved, note: '' }));
    } catch {}
  }, []);

  const set = (patch: Partial<Form>) => {
    setError('');
    setF((x) => ({ ...x, ...patch }));
  };

  const methods = settings.shippingMethods;
  const method = methods.find((m) => m.id === f.methodId);
  const needsAddress = !!method && !method.pickup;

  // mismo cálculo que la base (orderTotals / create_web_order): es solo la vista previa
  const preview = useMemo(() => {
    const pct = f.paymentMethod && DISCOUNTED_PAYMENTS.includes(f.paymentMethod) ? settings.transferDiscount : 0;
    const discount = Math.round((subtotal * pct) / 100) * 100;
    const free = !!method && !method.pickup && subtotal - discount >= settings.freeShippingFrom;
    const shipping = !method || method.pickup || free ? 0 : method.price;
    return { discount, shipping, free, total: Math.max(0, subtotal - discount + shipping) };
  }, [f.paymentMethod, method, subtotal, settings.transferDiscount, settings.freeShippingFrom]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (f.name.trim().length < 2) return setError('Ingresá tu nombre');
    if (!/^[0-9+() -]{8,25}$/.test(f.phone.trim())) return setError('Ingresá un teléfono válido (con característica)');
    if (!f.paymentMethod) return setError('Elegí cómo vas a pagar');
    if (!method) return setError('Elegí cómo te llega el pedido');
    if (needsAddress && (!f.address.trim() || !f.city.trim() || !f.province.trim())) return setError('Completá dirección, ciudad y provincia');

    // se abre la pestaña ya (en el click) para que el navegador no la bloquee; la URL se pone al confirmar
    const win = window.open('', '_blank');
    setSending(true);
    try {
      const res = await fetch('/api/pedidos', {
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
            shipping: { methodId: f.methodId, address: f.address, city: f.city, province: f.province, zip: f.zip },
            note: f.note,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.order) throw new Error(data.error || 'No pudimos registrar el pedido. Probá de nuevo o escribinos por WhatsApp.');
      const summary = data.order as Summary;

      try {
        const { note: _n, ...keep } = f;
        localStorage.setItem(SAVED_KEY, JSON.stringify(keep));
      } catch {}

      const url = wa(orderMessage(summary, lines, f, method.pickup ? '' : addressText(f)));
      if (win) win.location.href = url;
      else window.location.href = url;
      clear();
      onDone(url, summary);
    } catch (err) {
      win?.close();
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
        <button type="button" onClick={onBack} className="font-grotesk text-[11px] uppercase tracking-[0.16em] text-silver-400 hover:text-bone">
          ← Volver al carrito
        </button>

        <Group title="Tus datos">
          <Input label="Nombre y apellido" value={f.name} onChange={(v) => set({ name: v })} autoComplete="name" required />
          <Input label="WhatsApp / teléfono" value={f.phone} onChange={(v) => set({ phone: v })} autoComplete="tel" inputMode="tel" placeholder="342 555-1234" required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email (opcional)" value={f.email} onChange={(v) => set({ email: v })} autoComplete="email" inputMode="email" />
            <Input label="DNI (opcional)" value={f.dni} onChange={(v) => set({ dni: v })} inputMode="numeric" />
          </div>
        </Group>

        <Group title="¿Cómo te llega?">
          <div className="grid gap-2">
            {methods.map((m) => (
              <Choice key={m.id} name="envio" checked={f.methodId === m.id} onChange={() => set({ methodId: m.id })}>
                <span>{m.label}</span>
                <span className="text-silver-400">{m.pickup ? 'Sin costo' : preview.free && f.methodId === m.id ? 'Gratis' : m.price ? formatARS(m.price) : 'A cotizar'}</span>
              </Choice>
            ))}
          </div>
          {needsAddress && (
            <div className="mt-3 space-y-3">
              <Input label="Dirección" value={f.address} onChange={(v) => set({ address: v })} autoComplete="street-address" required />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Ciudad" value={f.city} onChange={(v) => set({ city: v })} autoComplete="address-level2" required />
                <Input label="Provincia" value={f.province} onChange={(v) => set({ province: v })} autoComplete="address-level1" required />
              </div>
              <Input label="Código postal (opcional)" value={f.zip} onChange={(v) => set({ zip: v })} autoComplete="postal-code" inputMode="numeric" />
            </div>
          )}
        </Group>

        <Group title="¿Cómo pagás?">
          <div className="grid gap-2">
            {PAYS.map((p) => (
              <Choice key={p} name="pago" checked={f.paymentMethod === p} onChange={() => set({ paymentMethod: p })}>
                <span>{PAYMENT_LABEL[p]}</span>
                <span className={DISCOUNTED_PAYMENTS.includes(p) ? 'font-bold text-bone' : 'text-silver-400'}>
                  {DISCOUNTED_PAYMENTS.includes(p)
                    ? discountLabel(settings.transferDiscount)
                    : p === 'tarjeta' && settings.maxInstallments > 1
                      ? `Hasta ${settings.maxInstallments} cuotas`
                      : 'Precio de lista'}
                </span>
              </Choice>
            ))}
          </div>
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
        <Row label="Subtotal" value={formatARS(subtotal)} />
        {preview.discount > 0 && <Row label={`Descuento ${discountLabel(settings.transferDiscount)}`} value={`−${formatARS(preview.discount)}`} />}
        {method && <Row label={method.label} value={method.pickup ? 'Sin costo' : preview.free ? 'Gratis' : preview.shipping ? formatARS(preview.shipping) : 'A cotizar'} />}
        <div className="flex items-baseline justify-between pt-1">
          <span className="font-grotesk text-label font-bold uppercase">Total</span>
          <span className="text-chrome font-sync text-xl font-bold tabular-nums">{formatARS(preview.total)}</span>
        </div>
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
          {sending ? 'Registrando pedido…' : 'Confirmar y enviar por WhatsApp'}
        </button>
        <p className="text-center font-grotesk text-[10px] uppercase tracking-[0.14em] text-silver-600">
          Te respondemos con el link de pago o los datos para transferir
        </p>
      </footer>
    </form>
  );
}

// ── mensaje de WhatsApp ─────────────────────────────────────

const addressText = (f: Form) => [f.address, f.city, f.province, f.zip && `CP ${f.zip}`].filter(Boolean).join(', ');

function orderMessage(s: Summary, lines: ReturnType<typeof useCart>['lines'], f: Form, address: string) {
  return [
    `¡Hola Narel! Hice el pedido #${s.code}:`,
    '',
    ...lines.map((l) => `• ${l.qty}x ${l.product.name} (${l.product.variant}) — ${l.size}`),
    '',
    `Pago: ${PAYMENT_LABEL[s.paymentMethod]}`,
    `Envío: ${s.shippingLabel}${address ? ` — ${address}` : ''}`,
    '',
    `Subtotal: ${formatARS(s.subtotal)}`,
    ...(s.discount > 0 ? [`Descuento: −${formatARS(s.discount)}`] : []),
    `Envío: ${s.shippingCost > 0 ? formatARS(s.shippingCost) : s.freeShipping ? 'gratis' : 'sin costo'}`,
    `Total: ${formatARS(s.total)}`,
    '',
    `A nombre de ${f.name.trim()} · ${f.phone.trim()}`,
    ...(f.note.trim() ? [`Nota: ${f.note.trim()}`] : []),
  ].join('\n');
}

// ── piezas del formulario ───────────────────────────────────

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

function Choice({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label
      className={`flex cursor-pointer items-center justify-between gap-3 border px-3 py-3 font-grotesk text-sm transition-colors ${
        checked ? 'border-bone bg-graphite text-bone' : 'border-silver-800 text-silver-300 hover:border-silver-500'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span aria-hidden className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${checked ? 'border-bone' : 'border-silver-600'}`}>
        {checked && <span className="h-2 w-2 rounded-full bg-bone" />}
      </span>
      <span className="flex flex-1 items-center justify-between gap-3 text-xs uppercase tracking-[0.08em]">{children}</span>
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between font-grotesk text-sm text-silver-300">
      <span className="uppercase tracking-[0.1em]">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
