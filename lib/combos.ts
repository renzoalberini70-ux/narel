// Combos del Sector 2x1: misma cuenta que hace la base (order_apply_combos / order_recalc).
// Acá es solo lo que ve el cliente antes de confirmar; lo que se cobra lo calcula la base.
import type { Promo } from './catalog';
import { DISCOUNTED_PAYMENTS, type PaymentMethodId, type PromoDef } from './store-types';

/**
 * El precio del combo es el de efectivo / transferencia. Con tarjeta rige el precio de lista del combo.
 * Mercado Pago va como crédito porque ahí adentro se puede pagar con crédito.
 * Si cambian, cambiarlos también en la función combo_price de la base.
 */
const LIST_FACTOR: Partial<Record<PaymentMethodId, number>> = { tarjeta: 1.36, mercadopago: 1.36, debito: 1.1 };
export const comboPrice = (total: number, method: PaymentMethodId) => Math.round(total * (LIST_FACTOR[method] ?? 1));

export type ComboLine = { key: string; qty: number; product: { price: number; promoId?: string; noTransferDiscount?: boolean } };
export type Combos = {
  /** Combos armados con lo que hay en el carrito. */
  applied: { promo: Promo; sets: number }[];
  /** Precio de lista de las prendas que entraron en un combo. */
  list: number;
  /** Lo que suman los combos en efectivo / transferencia. */
  total: number;
  /** Parte de `list` que no lleva el % OFF por transferencia (Boxys). */
  listFixed: number;
  /** Prendas fuera de combo que no llevan el % OFF por transferencia. */
  restFixed: number;
  /** Unidades de cada renglón que entraron en un combo. */
  units: Record<string, number>;
};

/** Arma todos los combos completos posibles, empezando por las prendas más caras. */
export function findCombos(lines: ComboLine[], promos: PromoDef[]): Combos {
  const r: Combos = { applied: [], list: 0, total: 0, listFixed: 0, restFixed: 0, units: {} };
  for (const promo of promos) {
    if (!promo.visible) continue;
    const units = lines
      .filter((l) => l.product.promoId === promo.id)
      .flatMap((l) => Array.from({ length: l.qty }, () => ({ key: l.key, price: l.product.price, fixed: !!l.product.noTransferDiscount })))
      .sort((a, b) => b.price - a.price);
    const sets = Math.floor(units.length / promo.qty);
    if (!sets) continue;
    r.applied.push({ promo, sets });
    r.total += sets * promo.total;
    for (const u of units.slice(0, sets * promo.qty)) {
      r.list += u.price;
      if (u.fixed) r.listFixed += u.price;
      r.units[u.key] = (r.units[u.key] ?? 0) + 1;
    }
  }
  for (const l of lines) if (l.product.noTransferDiscount) r.restFixed += l.product.price * (l.qty - (r.units[l.key] ?? 0));
  return r;
}

const pctOff = (n: number, pct: number) => Math.round((n * pct) / 100) * 100;

/** Total de las prendas según el medio de pago. El % OFF no se suma al combo ni a las prendas que no lo llevan, y el combo nunca sale más caro que comprar suelto. */
export function priceProducts(subtotal: number, combos: Pick<Combos, 'list' | 'total' | 'listFixed' | 'restFixed'>, method: PaymentMethodId, pct: number) {
  const { list, listFixed, restFixed } = combos;
  const combo = combos.total > 0 ? Math.min(comboPrice(combos.total, method), list - pctOff(list - listFixed, pct)) : 0;
  const rest = subtotal - list;
  const discount = pctOff(rest - restFixed, pct);
  return { combo, rest, discount, products: combo + rest - discount };
}

/** % OFF automático del medio de pago. */
export const methodPct = (method: PaymentMethodId | '', transferDiscount: number) => (method && DISCOUNTED_PAYMENTS.includes(method) ? transferDiscount : 0);
