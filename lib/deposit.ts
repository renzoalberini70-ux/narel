import type { PaymentMethodId } from './store-types';

/** Retiro en el local pagando por transferencia: se reserva con una seña y el resto se abona al retirar. Con otro medio se paga el total. */
export const PICKUP_DEPOSIT = 0.2;
export const PICKUP_NOTICE = `Con retiro en local y pago por transferencia, se abona una seña de la prenda con un ${PICKUP_DEPOSIT * 100}%.`;

export const depositOf = (total: number) => Math.round(total * PICKUP_DEPOSIT);

/** El pedido se señó (o se va a señar): retiro en el local pagado por transferencia. */
export const hasDeposit = (pickup: boolean, method: PaymentMethodId) => pickup && method === 'transferencia';
