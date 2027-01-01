'use client';

/* eslint-disable @next/next/no-img-element */
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ORIGIN_LABEL,
  PAYMENT_CHOICES,
  PAYMENT_LABEL,
  normName,
  stockKey,
  type DbProduct,
  type Order,
  type OrderOrigin,
  type OrderStatus,
  type PaymentMethodId,
  type PromoDef,
  type ShippingMethod,
} from '@/lib/store-types';
import { createOrder, updateOrder, type OrderInput } from '@/app/panel/actions';
import { useAction, useUnsavedWarning } from '../client';
import { Field, SectionTitle, btn, cls, inputCls } from '../ui';
import { cardPrices, charge, methodPct, PRICE_RULES, priceKind, quoteLines, type MixedCombo } from '@/lib/combos';
import { money } from '../format';

export type ProductLite = Pick<DbProduct, 'id' | 'name' | 'variant' | 'price' | 'sizeGroups' | 'stock' | 'category' | 'promoId'> & { image?: string };

type Line = { key: string; productId: string; sizes: Record<string, string>; qty: number; unitPrice: number };

type Props = {
  products: ProductLite[];
  promos: PromoDef[];
  mix?: MixedCombo;
  /** Sector 2x1 prendido: apagado no se arma ningún combo. */
  promosOn: boolean;
  shippingMethods: ShippingMethod[];
  transferDiscount: number;
  freeShippingFrom: number;
  order?: Order;
};

let seq = 0;
const lineKey = () => `l${++seq}`;

function sizesFromText(p: ProductLite, text: string): Record<string, string> {
  if (p.sizeGroups.length === 1) return { [p.sizeGroups[0].label]: text };
  const out: Record<string, string> = {};
  for (const part of text.split(' / ')) {
    const g = p.sizeGroups.find((x) => part.startsWith(`${x.label} `));
    if (g) out[g.label] = part.slice(g.label.length + 1);
  }
  return out;
}

function sizeText(p: ProductLite, sizes: Record<string, string>) {
  if (p.sizeGroups.some((g) => !sizes[g.label])) return null;
  return p.sizeGroups.length === 1 ? sizes[p.sizeGroups[0].label] : p.sizeGroups.map((g) => `${g.label} ${sizes[g.label]}`).join(' / ');
}

export function OrderForm({ promos, mix, promosOn, products, shippingMethods, transferDiscount, freeShippingFrom, order }: Props) {
  const router = useRouter();
  const { pending, exec } = useAction();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [origin, setOrigin] = useState<OrderOrigin>(order?.origin ?? 'whatsapp');
  const [status, setStatus] = useState<OrderStatus>('esperando_pago');
  const [payment, setPayment] = useState<PaymentMethodId>(order?.paymentMethod ?? 'transferencia');
  const [customer, setCustomer] = useState(order?.customer ?? { name: '', phone: '', email: '', dni: '' });
  const [ship, setShip] = useState({
    methodId: order?.shipping.methodId ?? '',
    address: order?.shipping.address ?? '',
    city: order?.shipping.city ?? '',
    province: order?.shipping.province ?? '',
    zip: order?.shipping.zip ?? '',
    cost: order?.shipping.cost ?? 0,
    tracking: order?.shipping.tracking ?? '',
  });
  const [lines, setLines] = useState<Line[]>(
    () =>
      order?.items.map((i) => {
        const p = byId.get(i.productId);
        return { key: lineKey(), productId: i.productId, sizes: p ? sizesFromText(p, i.size) : {}, qty: i.qty, unitPrice: i.unitPrice };
      }) ?? [],
  );
  // un pedido que ya existe conserva las reglas de precio con que se hizo
  const rules = order?.priceRules ?? PRICE_RULES;
  // null = automático según el medio de pago
  const [discountPct, setDiscountPct] = useState<number | null>(order ? (order.discountPct === methodPct(order.paymentMethod, transferDiscount, rules) ? null : order.discountPct) : null);
  const [extraDiscount, setExtraDiscount] = useState(order?.extraDiscount ?? 0);
  const [note, setNote] = useState(order?.note ?? '');
  const [internalNote, setInternalNote] = useState(order?.internalNote ?? '');
  const [search, setSearch] = useState('');
  const [dirty, setDirty] = useState(false);
  useUnsavedWarning(dirty);

  const touch = <T,>(fn: (v: T) => void) => (v: T) => {
    setDirty(true);
    fn(v);
  };

  const method = shippingMethods.find((m) => m.id === ship.methodId);
  const effectivePct = discountPct ?? methodPct(payment, transferDiscount, rules);
  // mientras no se toquen las prendas valen los precios con que se hizo el pedido; si cambian, se rehace la cuenta (igual que la base)
  const itemsKey = JSON.stringify(lines.map((l) => [l.productId, l.sizes, l.qty, l.unitPrice]));
  const [savedItems] = useState(itemsKey);
  const quote = useMemo(() => {
    if (order && itemsKey === savedItems) return order.quote;
    return quoteLines(
      lines.map((l) => {
        const promo = promos.find((p) => p.id === byId.get(l.productId)?.promoId);
        return {
          key: l.key,
          qty: l.qty,
          product: { price: l.unitPrice, promoId: promo?.id, ...(promo?.fixedPrice ? { fixedPrice: true, card: cardPrices(l.unitPrice, promo) } : {}) },
        };
      }),
      promos.map((p) => ({ ...p, visible: p.visible && promosOn })),
      mix,
    );
  }, [order, itemsKey, savedItems, lines, promos, mix, promosOn, byId]);
  const totals = (() => {
    const c = charge(quote, payment, effectivePct, rules);
    const shippingCost = method?.pickup ? 0 : ship.cost;
    return { ...c, shippingCost, total: Math.max(0, c.products - Math.max(0, extraDiscount) + Math.max(0, shippingCost)) };
  })();
  const { shippingCost } = totals;
  const promoDiff = totals.promo - quote.comboList - quote.fixedList;

  const results = useMemo(() => {
    const q = normName(search);
    if (!q) return [];
    return products.filter((p) => normName(`${p.name} ${p.variant}`).includes(q)).slice(0, 8);
  }, [search, products]);

  const addProduct = (p: ProductLite) => {
    setDirty(true);
    setLines((ls) => [...ls, { key: lineKey(), productId: p.id, sizes: {}, qty: 1, unitPrice: p.price }]);
    setSearch('');
  };
  const patchLine = (key: string, patch: Partial<Line>) => {
    setDirty(true);
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const pickMethod = (id: string) => {
    const m = shippingMethods.find((x) => x.id === id);
    setDirty(true);
    setShip((s) => ({ ...s, methodId: id, cost: !m || m.pickup ? 0 : freeShippingFrom && totals.products - extraDiscount >= freeShippingFrom ? 0 : m.price }));
  };

  const submit = async () => {
    const missing = lines.find((l) => {
      const p = byId.get(l.productId);
      return !p || !sizeText(p, l.sizes);
    });
    if (lines.length === 0) return alert('Agregá al menos una prenda');
    if (missing) return alert('Elegí el talle de todas las prendas');
    const input: OrderInput = {
      origin,
      status,
      paymentMethod: payment,
      rules,
      customer,
      shipping: { ...ship, cost: shippingCost },
      items: lines.map((l) => ({ productId: l.productId, size: sizeText(byId.get(l.productId)!, l.sizes)!, qty: l.qty, unitPrice: l.unitPrice })),
      discountPct,
      extraDiscount,
      note,
      internalNote,
    };
    if (order) {
      const r = await exec(() => updateOrder(order.id, input), 'Pedido actualizado');
      if (r?.ok) {
        setDirty(false);
        router.push(`/panel/pedidos?q=${order.code}`);
      }
    } else {
      const r = await exec(() => createOrder(input), 'Pedido creado');
      if (r?.ok && 'code' in r) {
        setDirty(false);
        router.push(`/panel/pedidos?q=${r.code}`);
      }
    }
  };

  const upd = <K extends keyof typeof customer>(k: K) => (e: React.ChangeEvent<HTMLInputElement>) => touch(setCustomer)({ ...customer, [k]: e.target.value });
  const updShip = <K extends keyof typeof ship>(k: K) => (e: React.ChangeEvent<HTMLInputElement>) => touch(setShip)({ ...ship, [k]: e.target.value });

  return (
    <div className="max-w-5xl">
      <SectionTitle>Prendas</SectionTitle>
      <div className="relative">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar producto por nombre o color para agregarlo…" className={inputCls} />
        {results.length > 0 && (
          <ul className="absolute inset-x-0 z-20 border border-t-0 border-edge bg-surface shadow-lg">
            {results.map((p) => {
              const total = p.sizeGroups.reduce((a, g) => a + g.sizes.reduce((b, s) => b + (p.stock[stockKey(g.label, s)] ?? 0), 0), 0);
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => addProduct(p)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-canvas">
                    <span className="h-10 w-8 shrink-0 overflow-hidden bg-raised">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</span>
                    <span className="flex-1 font-grotesk text-[14px]">
                      <strong>{p.name}</strong> <span className="text-dim">· {p.variant}</span>
                    </span>
                    <span className="font-mono text-[12px] text-dim">{total} u. · {money(p.price)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {lines.length > 0 && (
        <ul className="mt-4 divide-y divide-edge rounded-lg border border-edge bg-surface">
          {lines.map((l) => {
            const p = byId.get(l.productId);
            if (!p) return <li key={l.key} className="px-4 py-3 text-sm text-red-400">Producto borrado</li>;
            return (
              <li key={l.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="h-12 w-10 shrink-0 overflow-hidden bg-raised">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-[160px] flex-1 font-grotesk text-[14px]">
                  <strong>{p.name}</strong>
                  <span className="block text-dim">{p.variant}</span>
                </span>
                {p.sizeGroups.map((g) => (
                  <select
                    key={g.label}
                    value={l.sizes[g.label] ?? ''}
                    onChange={(e) => patchLine(l.key, { sizes: { ...l.sizes, [g.label]: e.target.value } })}
                    className={cls('border bg-surface px-2 py-2 font-mono text-[12px]', l.sizes[g.label] ? 'border-edge' : 'border-amber-400/60')}
                  >
                    <option value="">{p.sizeGroups.length > 1 ? g.label : 'Talle'}</option>
                    {g.sizes.map((s) => {
                      const n = p.stock[stockKey(g.label, s)] ?? 0;
                      return (
                        <option key={s} value={s}>
                          {s} ({n})
                        </option>
                      );
                    })}
                  </select>
                ))}
                <label className="flex items-center gap-1 font-mono text-[11px] text-dim">
                  CANT
                  <input type="number" min={1} max={99} value={l.qty} onChange={(e) => patchLine(l.key, { qty: Math.max(1, Number(e.target.value) || 1) })} className="w-14 border border-edge px-2 py-2 text-fg" />
                </label>
                <label className="flex items-center gap-1 font-mono text-[11px] text-dim">
                  $
                  <input type="number" min={0} step={100} value={l.unitPrice} onChange={(e) => patchLine(l.key, { unitPrice: Math.max(0, Number(e.target.value) || 0) })} className="w-24 border border-edge px-2 py-2 text-fg" />
                </label>
                <button type="button" onClick={() => { setDirty(true); setLines((ls) => ls.filter((x) => x.key !== l.key)); }} className="font-mono text-[18px] leading-none text-dim hover:text-red-400" aria-label="Quitar">
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-10 grid gap-x-10 lg:grid-cols-2">
        <div>
          <SectionTitle>Cliente</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre y apellido" className="sm:col-span-2"><input value={customer.name} onChange={upd('name')} className={inputCls} /></Field>
            <Field label="Teléfono / WhatsApp"><input value={customer.phone} onChange={upd('phone')} className={inputCls} placeholder="342 5123456" /></Field>
            <Field label="DNI"><input value={customer.dni} onChange={upd('dni')} className={inputCls} /></Field>
            <Field label="Email" className="sm:col-span-2"><input type="email" value={customer.email} onChange={upd('email')} className={inputCls} /></Field>
          </div>

          <SectionTitle>Entrega</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Método" className="sm:col-span-2">
              <select value={ship.methodId} onChange={(e) => pickMethod(e.target.value)} className={inputCls}>
                <option value="">— Sin definir —</option>
                {shippingMethods.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}{m.pickup ? '' : ` · ${money(m.price)}`}</option>
                ))}
              </select>
            </Field>
            {method && !method.pickup && (
              <>
                <Field label="Dirección" className="sm:col-span-2"><input value={ship.address} onChange={updShip('address')} className={inputCls} placeholder="Calle, número, piso" /></Field>
                <Field label="Ciudad"><input value={ship.city} onChange={updShip('city')} className={inputCls} /></Field>
                <Field label="Provincia"><input value={ship.province} onChange={updShip('province')} className={inputCls} /></Field>
                <Field label="Código postal"><input value={ship.zip} onChange={updShip('zip')} className={inputCls} /></Field>
                <Field label="Costo del envío" hint={freeShippingFrom ? `Gratis desde ${money(freeShippingFrom)}` : undefined}>
                  <input type="number" min={0} step={100} value={ship.cost} onChange={(e) => touch(setShip)({ ...ship, cost: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} />
                </Field>
                <Field label="Código de seguimiento" className="sm:col-span-2"><input value={ship.tracking} onChange={updShip('tracking')} className={inputCls} /></Field>
              </>
            )}
          </div>
        </div>

        <div>
          <SectionTitle>Pago</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Origen">
              <select value={origin} onChange={(e) => touch(setOrigin)(e.target.value as OrderOrigin)} className={inputCls}>
                {(Object.keys(ORIGIN_LABEL) as OrderOrigin[]).map((o) => <option key={o} value={o}>{ORIGIN_LABEL[o]}</option>)}
              </select>
            </Field>
            <Field label="Medio de pago">
              <select value={payment} onChange={(e) => touch(setPayment)(e.target.value as PaymentMethodId)} className={inputCls}>
                {(payment === 'tarjeta' ? [...PAYMENT_CHOICES, payment] : PAYMENT_CHOICES).map((p) => <option key={p} value={p}>{PAYMENT_LABEL[p]}</option>)}
              </select>
            </Field>
            <Field
              label="Descuento %"
              hint={discountPct == null ? 'Automático según el medio de pago' : <button type="button" className="underline" onClick={() => touch(setDiscountPct)(null)}>Volver a automático</button>}
            >
              <input type="number" min={0} max={90} value={Math.round(effectivePct * 100)} onChange={(e) => touch(setDiscountPct)(Math.min(90, Math.max(0, Number(e.target.value) || 0)) / 100)} className={inputCls} />
            </Field>
            <Field label="Descuento manual $" hint="Redondeos, arreglos, etc. Los combos se calculan solos.">
              <input type="number" min={0} step={100} value={extraDiscount} onChange={(e) => touch(setExtraDiscount)(Math.max(0, Number(e.target.value) || 0))} className={inputCls} />
            </Field>
            {!order && (
              <Field label="Estado al crearlo" className="sm:col-span-2" hint={status === 'esperando_pago' ? 'No descuenta stock hasta que lo marques pagado.' : 'Descuenta el stock en el momento.'}>
                <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} className={inputCls}>
                  <option value="esperando_pago">Esperando pago</option>
                  <option value="pagado">Pagado (falta preparar / despachar)</option>
                  <option value="entregado">Entregado (venta en el local)</option>
                </select>
              </Field>
            )}
            <Field label="Nota del cliente" className="sm:col-span-2"><textarea value={note} onChange={(e) => touch(setNote)(e.target.value)} rows={2} className={inputCls} /></Field>
            <Field label="Nota interna" className="sm:col-span-2"><textarea value={internalNote} onChange={(e) => touch(setInternalNote)(e.target.value)} rows={2} className={inputCls} /></Field>
          </div>

          <dl className="mt-6 space-y-1.5 rounded-lg border border-edge bg-surface p-5 font-grotesk text-[14px]">
            <div className="flex justify-between text-dim"><dt>Subtotal</dt><dd className="tabular-nums">{money(quote.subtotal)}</dd></div>
            {totals.discount > 0 && <div className="flex justify-between text-dim"><dt>Descuento {Math.round(effectivePct * 100)}%</dt><dd className="tabular-nums">− {money(totals.discount)}</dd></div>}
            {promoDiff !== 0 && (
              <div className="flex justify-between text-dim">
                <dt>Prendas en promo: {priceKind(payment, rules) === 'cash' ? 'precio promocional' : 'precio de lista'} ({money(totals.promo)})</dt>
                <dd className="tabular-nums">{promoDiff < 0 ? '−' : '+'} {money(Math.abs(promoDiff))}</dd>
              </div>
            )}
            {extraDiscount > 0 && <div className="flex justify-between text-dim"><dt>Descuento manual</dt><dd className="tabular-nums">− {money(extraDiscount)}</dd></div>}
            {method && !method.pickup && <div className="flex justify-between text-dim"><dt>Envío</dt><dd className="tabular-nums">{shippingCost ? money(shippingCost) : 'Gratis'}</dd></div>}
            <div className="flex justify-between border-t border-edge pt-2 text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(totals.total)}</dd></div>
          </dl>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-edge bg-canvas/95 px-4 py-4 backdrop-blur lg:left-64 md:px-10 xl:px-14">
        <div className="flex max-w-5xl items-center gap-4">
          <button onClick={submit} disabled={pending} className={btn.primary}>
            {pending ? 'Guardando…' : order ? 'Guardar cambios' : 'Crear pedido'}
          </button>
          <span className="font-mono text-[12px] text-dim">
            {lines.reduce((a, l) => a + l.qty, 0)} prendas · {money(totals.total)}
          </span>
          <button type="button" onClick={() => router.back()} className={`${btn.link} ml-auto`}>Volver</button>
        </div>
      </div>
    </div>
  );
}
