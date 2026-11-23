import type { OrderStatus, ReturnStatus } from '@/lib/store-types';
import type { Tone } from '../ui';

export const statusTone = (s: OrderStatus): Tone =>
  ({ esperando_pago: 'amber', pagado: 'blue', despachado: 'neutral', entregado: 'green', cancelado: 'gray' } as const)[s];

export const returnTone = (s: ReturnStatus): Tone =>
  ({ pendiente: 'red', en_proceso: 'amber', resuelto: 'green', rechazado: 'gray' } as const)[s];
