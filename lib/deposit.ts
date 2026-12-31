import type { PaymentMethodId } from './store-types';

/** Retiro en el local pagando por transferencia: se puede señar y abonar el resto al retirar, o transferir el total. Con otro medio se paga el total. */
export const PICKUP_DEPOSIT = 0.2;
export const PICKUP_NOTICE = `Con retiro en local y pago por transferencia, podés señar la prenda con un ${PICKUP_DEPOSIT * 100}% o pagarla entera.`;

export const depositOf = (total: number) => Math.round(total * PICKUP_DEPOSIT);

/** El pedido se señó (o se va a señar): retiro en el local pagado por transferencia. */
export const hasDeposit = (pickup: boolean, method: PaymentMethodId) => pickup && method === 'transferencia';
