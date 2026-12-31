import type { Order } from './store-types';

/**
 * La seña ya no existe: siempre se paga el total. Esto es solo para que el panel siga mostrando el resto a cobrar
 * de los pedidos web que se hicieron mientras estuvo (retiro en el local + transferencia, desde el 30/12/2026).
 */
const DEPOSIT = 0.2;
const SINCE = Date.parse('2026-12-30T13:29:00-03:00');

/** Seña de un pedido viejo, o 0 si no llevaba. */
export const oldDepositOf = (o: Pick<Order, 'origin' | 'paymentMethod' | 'priceRules' | 'createdAt' | 'total'> & { shipping: Pick<Order['shipping'], 'pickup'> }) =>
  o.origin === 'web' && o.priceRules === 1 && o.shipping.pickup && o.paymentMethod === 'transferencia' && Date.parse(o.createdAt) >= SINCE
    ? Math.round(o.total * DEPOSIT)
    : 0;
