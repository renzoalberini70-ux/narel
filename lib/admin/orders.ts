// Reglas de pedidos (servidor). Trabajan sobre el borrador de `mutateDb`.
import {
  ORDER_STATUS_LABEL,
  orderTotals,
  stockKeysFor,
  type Db,
  type Order,
  type OrderItem,
  type OrderStatus,
} from '@/lib/store-types';

/** Estados en los que la mercadería ya salió del stock. */
export const CONSUMES_STOCK: OrderStatus[] = ['pagado', 'despachado', 'entregado'];

export const nowIso = () => new Date().toISOString();

export function log(o: { history: { at: string; text: string }[] }, text: string) {
  o.history.unshift({ at: nowIso(), text });
}

/** Descuenta (sign = -1) o devuelve (sign = +1) el stock de un pedido. Devuelve avisos. */
export function moveStock(db: Db, order: Order, sign: -1 | 1): string[] {
  const warnings: string[] = [];
  for (const it of order.items) {
    const p = db.products.find((x) => x.id === it.productId);
    if (!p) {
      warnings.push(`${it.name}: el producto ya no existe, no se tocó el stock`);
      continue;
    }
    for (const key of it.stockKeys) {
      const before = p.stock[key] ?? 0;
      const after = before + sign * it.qty;
      if (after < 0) warnings.push(`${it.name} (${key.split('|')[1]}): no alcanzaba el stock (${before}), quedó en 0`);
      p.stock[key] = Math.max(0, after);
    }
    p.updatedAt = nowIso();
  }
  return warnings;
}

/** Cambia el estado aplicando las reglas de stock. */
export function changeStatus(db: Db, order: Order, status: OrderStatus, extra?: string) {
  if (order.status === status) return;
  const wantsStock = CONSUMES_STOCK.includes(status);
  if (wantsStock && !order.stockApplied) {
    const w = moveStock(db, order, -1);
    order.stockApplied = true;
    log(order, 'Se descontó el stock');
    w.forEach((x) => log(order, `⚠ ${x}`));
  }
  if (!wantsStock && order.stockApplied) {
    moveStock(db, order, 1);
    order.stockApplied = false;
    log(order, 'Se devolvió el stock');
  }
  log(order, `${ORDER_STATUS_LABEL[order.status]} → ${ORDER_STATUS_LABEL[status]}${extra ? ` · ${extra}` : ''}`);
  order.status = status;
  order.updatedAt = nowIso();
}

export type ItemInput = { productId: string; size: string; qty: number; unitPrice?: number };

/** Arma los renglones desde el catálogo (precio y nombre del servidor, no del navegador). */
export function buildItems(db: Db, input: ItemInput[], allowPriceOverride: boolean): OrderItem[] {
  if (!Array.isArray(input) || input.length === 0) throw new Error('El pedido no tiene prendas');
  if (input.length > 40) throw new Error('Demasiados renglones');
  return input.map((i) => {
    const p = db.products.find((x) => x.id === i.productId);
    if (!p) throw new Error('Hay un producto que no existe');
    const qty = Math.floor(Number(i.qty));
    if (!(qty >= 1 && qty <= 99)) throw new Error(`Cantidad inválida en ${p.name}`);
    const keys = stockKeysFor(p.sizeGroups, String(i.size));
    if (!keys) throw new Error(`Talle inválido en ${p.name}`);
    const price = allowPriceOverride && i.unitPrice != null && Number(i.unitPrice) >= 0 ? Math.round(Number(i.unitPrice)) : p.price;
    return {
      productId: p.id,
      name: p.name,
      variant: p.variant,
      image: p.images[0],
      size: String(i.size),
      stockKeys: keys,
      qty,
      unitPrice: price,
    };
  });
}

export function recalc(o: Order) {
  const t = orderTotals({ items: o.items, discountPct: o.discountPct, extraDiscount: o.extraDiscount, shippingCost: o.shipping.cost });
  o.subtotal = t.subtotal;
  o.total = t.total;
}
