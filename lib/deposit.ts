import type { PaymentMethodId } from './store-types';

/** Retiro en el local: la prenda se reserva con una seña por transferencia y el resto se abona al retirar. */
export const PICKUP_DEPOSIT = 0.2;
export const PICKUP_NOTICE = `Con retiro en local, se abona una seña de la prenda con un ${PICKUP_DEPOSIT * 100}%. ¡Solo transferencia!`;

export const depositOf = (total: number) => Math.round(total * PICKUP_DEPOSIT);

/** El pedido se señó (o se va a señar): retiro en el local pagado por transferencia. */
export const hasDeposit = (pickup: boolean, method: PaymentMethodId) => pickup && method === 'transferencia';
