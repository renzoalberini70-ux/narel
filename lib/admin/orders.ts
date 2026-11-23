// Reglas de pedidos: viven en la base (supabase/migrations/…_create_orders.sql).
//   - stock: se descuenta al pasar a pagado / despachado / entregado y vuelve al cancelar
//   - totales: subtotal − descuento % (redondeo a $100) − descuento manual + envío
// Acá queda solo la forma de los renglones que manda el panel.

/** Renglón de un pedido tal como lo arma el panel o el carrito. `size`: "M" o "Campera L / Baggy 42". */
export type ItemInput = { productId: string; size: string; qty: number; unitPrice?: number };
