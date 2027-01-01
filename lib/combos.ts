// Precio de un pedido según el medio de pago. ÚNICA cuenta del sitio: la usan el carrito, el checkout y el panel.
// Es la misma que hace la base (order_apply_combos / order_recalc): `npm test` compara las dos.
// Lo que se cobra lo calcula siempre la base; acá es lo que se ve antes de confirmar.
import type { Promo } from './catalog';
import type { PaymentMethodId } from './store-types';

/** Precio de lista (al peso) con crédito y con débito. */
export type CardPrices = { credit: number; debit: number };

/** Suma un recargo y redondea al peso. En milésimos, para que no haya errores de decimales. */
const plus = (n: number, surcharge = 0) => Math.round((n * Math.round((1 + surcharge) * 1000)) / 1000);
export const cardPrices = (n: number, promo: { creditSurcharge?: number; debitSurcharge?: number }): CardPrices => ({
  credit: plus(n, promo.creditSurcharge),
  debit: plus(n, promo.debitSurcharge),
});

/**
 * Reglas con que se hizo un pedido (orders.price_rules). No cambian nunca:
 * 1 = las de antes: Mercado Pago a precio de lista y seña con retiro + transferencia · 2 = Mercado Pago al precio de transferencia.
 */
export type PriceRules = 1 | 2;
export const PRICE_RULES: PriceRules = 2;

/** Con qué precio se cobra cada medio (en la base: order_price_kind). 'tarjeta' es de los pedidos viejos y va como crédito. */
export const priceKind = (method: PaymentMethodId | '', rules: PriceRules = PRICE_RULES): 'cash' | 'credit' | 'debit' =>
  method === 'credito' || method === 'tarjeta' || (method === 'mercadopago' && rules === 1) ? 'credit' : method === 'debito' ? 'debit' : 'cash';

export type PriceLine = { key: string; qty: number; product: { price: number; promoId?: string; fixedPrice?: boolean; card?: CardPrices } };
export type PricePromo = Promo & { visible: boolean };
/** Combo mixto: una prenda del combo `a` + una del combo `b` a precio cerrado (ej. 1 Boxy + 1 Bermuda). */
export type MixedCombo = {
  title: string;
  a: string;
  b: string;
  total: number;
  /** Precio de lista con tarjeta. */
  card: CardPrices;
  visible: boolean;
  /** Recargos sobre el promocional. Solo llegan al panel. */
  creditSurcharge?: number;
  debitSurcharge?: number;
};

/** El combo mixto vale si está prendido y sus dos combos también, con prendas de precio fijo. */
export function activeMix(mix: MixedCombo | undefined, promos: PricePromo[]) {
  const ok = (id: string) => promos.some((p) => p.id === id && p.visible && p.fixedPrice);
  return mix?.visible && ok(mix.a) && ok(mix.b) ? mix : undefined;
}

/** Los mismos datos que guarda cada pedido en la base. `combo*` = combos comunes · `fixed*` = prendas de precio fijo, sueltas y en combo. */
export type QuoteTotals = {
  subtotal: number;
  comboList: number;
  comboTotal: number;
  comboCredit: number;
  comboDebit: number;
  fixedList: number;
  fixedCash: number;
  fixedCredit: number;
  fixedDebit: number;
};
export type Quote = QuoteTotals & {
  /** Combos que se armaron. */
  applied: { promo: PricePromo; sets: number }[];
  /** Combos mixtos que se armaron. */
  mixed?: { mix: MixedCombo; sets: number };
  /** Unidades de cada renglón que entraron en un combo. */
  units: Record<string, number>;
};

const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((a, x) => a + f(x), 0);

/**
 * Arma los combos del pedido. Con el combo mixto prendido prueba todas las cantidades posibles y queda la más barata
 * para el cliente; si empatan, los combos de siempre. Una prenda nunca cuenta en dos combos.
 */
export function quoteLines(lines: PriceLine[], promos: PricePromo[], mix?: MixedCombo): Quote {
  const mx = activeMix(mix, promos);
  const base = arrange(lines, promos);
  if (!mx) return base;
  const count = (id: string) => sum(lines.filter((l) => l.product.promoId === id), (l) => l.qty);
  const max = Math.min(count(mx.a), count(mx.b));
  const tries = [base, ...Array.from({ length: max }, (_, i) => arrange(lines, promos, mx, i + 1))];
  const best = tries.reduce((a, b) => (b.fixedCash < a.fixedCash ? b : a));
  // con tarjeta puede convenir otra forma de combinar si los recargos son distintos
  return { ...best, fixedCredit: Math.min(...tries.map((t) => t.fixedCredit)), fixedDebit: Math.min(...tries.map((t) => t.fixedDebit)) };
}

/** Arma `m` combos mixtos con las prendas más caras de cada grupo y, con las demás, todos los combos completos posibles. */
function arrange(lines: PriceLine[], promos: PricePromo[], mix?: MixedCombo, m = 0): Quote {
  const q: Quote = {
    subtotal: sum(lines, (l) => l.product.price * l.qty),
    comboList: 0, comboTotal: 0, comboCredit: 0, comboDebit: 0,
    fixedList: 0, fixedCash: 0, fixedCredit: 0, fixedDebit: 0,
    applied: [], units: {},
  };
  // las prendas de precio fijo cuentan siempre, aunque su combo esté oculto
  for (const { product: p, qty } of lines) {
    if (!p.fixedPrice) continue;
    q.fixedList += p.price * qty;
    q.fixedCash += p.price * qty;
    q.fixedCredit += (p.card?.credit ?? p.price) * qty;
    q.fixedDebit += (p.card?.debit ?? p.price) * qty;
  }
  for (const promo of promos) {
    if (!promo.visible) continue;
    const units = lines
      .filter((l) => l.product.promoId === promo.id)
      .flatMap((l) => Array.from({ length: l.qty }, () => ({ key: l.key, p: l.product })))
      .sort((a, b) => b.p.price - a.p.price);
    if (mix && (promo.id === mix.a || promo.id === mix.b)) {
      for (const u of units.splice(0, m)) {
        q.units[u.key] = (q.units[u.key] ?? 0) + 1;
        q.fixedCash -= u.p.price;
        q.fixedCredit -= u.p.card?.credit ?? u.p.price;
        q.fixedDebit -= u.p.card?.debit ?? u.p.price;
      }
    }
    const sets = Math.floor(units.length / promo.qty);
    if (!sets) continue;
    const used = units.slice(0, sets * promo.qty);
    q.applied.push({ promo, sets });
    for (const u of used) q.units[u.key] = (q.units[u.key] ?? 0) + 1;

    const list = sum(used, (u) => u.p.price);
    const total = sets * promo.total;
    const credit = sets * (promo.card?.credit ?? promo.total);
    const debit = sets * (promo.card?.debit ?? promo.total);
    if (promo.fixedPrice) {
      // esas unidades pasan de su precio suelto al del combo (que nunca sale más caro)
      const looseCredit = sum(used, (u) => u.p.card?.credit ?? u.p.price);
      const looseDebit = sum(used, (u) => u.p.card?.debit ?? u.p.price);
      q.fixedCash += Math.min(total, list) - list;
      q.fixedCredit += Math.min(credit, looseCredit) - looseCredit;
      q.fixedDebit += Math.min(debit, looseDebit) - looseDebit;
    } else {
      q.comboList += list;
      q.comboTotal += total;
      q.comboCredit += credit;
      q.comboDebit += debit;
    }
  }
  if (mix && m > 0) {
    q.mixed = { mix, sets: m };
    q.fixedCash += m * mix.total;
    q.fixedCredit += m * mix.card.credit;
    q.fixedDebit += m * mix.card.debit;
  }
  return q;
}

const pctOff = (n: number, pct: number) => Math.round((n * pct) / 100) * 100;

/** Lo que se cobra por las prendas con un medio de pago. `pct`: % OFF, que va solo sobre las prendas comunes fuera de combo. */
export function charge(q: QuoteTotals, method: PaymentMethodId | '', pct: number, rules: PriceRules = PRICE_RULES) {
  const kind = priceKind(method, rules);
  const by = (cash: number, credit: number, debit: number) => (kind === 'credit' ? credit : kind === 'debit' ? debit : cash);
  // el combo común nunca sale más caro que sus prendas sueltas
  const combo = q.comboTotal > 0 ? Math.min(by(q.comboTotal, q.comboCredit, q.comboDebit), q.comboList - pctOff(q.comboList, pct)) : q.comboList;
  const fixed = by(q.fixedCash, q.fixedCredit, q.fixedDebit);
  const rest = q.subtotal - q.comboList - q.fixedList;
  const discount = pctOff(rest, pct);
  return {
    /** Combos comunes. */
    combo,
    /** Prendas de precio fijo, sueltas y en combo. */
    fixed,
    /** Todo lo que está en promo (combos + precio fijo). */
    promo: combo + fixed,
    /** Prendas comunes fuera de combo, a precio de lista. */
    rest,
    discount,
    products: rest - discount + combo + fixed,
  };
}

/** Pagos que llevan el descuento y el precio promocional: transferencia, efectivo y Mercado Pago (dinero en cuenta). */
export const isCashMethod = (method: PaymentMethodId | '', rules: PriceRules = PRICE_RULES) =>
  method !== '' && method !== 'a_definir' && priceKind(method, rules) === 'cash';
/** % OFF automático del medio de pago. */
export const methodPct = (method: PaymentMethodId | '', transferDiscount: number, rules: PriceRules = PRICE_RULES) =>
  isCashMethod(method, rules) ? transferDiscount : 0;
