import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { publicClient } from '@/lib/db';
import { isGatewayMethod, onlinePaymentsReady, syncOrderPayments, syncPayment } from '@/lib/payments/gateway';
import { OrderStatusView, type WebOrder } from '@/components/order/OrderStatusView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Tu pedido — Narel',
  robots: { index: false, follow: false },
};

const load = async (code: string) => {
  const { data } = await publicClient().rpc('web_order_status', { p_code: code });
  return data as unknown as WebOrder | null;
};

/**
 * Página del pedido que ve el cliente: después de pagar con Mercado Pago (vuelve acá) o
 * para ver los datos de la transferencia y subir el comprobante.
 * Al entrar se consulta el pago en Mercado Pago, así el estado está al día aunque el aviso
 * (webhook) todavía no haya llegado.
 */
export default async function PedidoPage({
  params,
  searchParams,
}: {
  params: { code: string };
  searchParams: { payment_id?: string; collection_id?: string; error?: string };
}) {
  const code = params.code.toUpperCase();
  if (!/^[A-Z2-9]{8}$/.test(code)) notFound();

  let order = await load(code);
  if (!order) notFound();

  if (order.status === 'esperando_pago' && isGatewayMethod(order.paymentMethod)) {
    try {
      const pid = searchParams.payment_id ?? searchParams.collection_id;
      if (pid && pid !== 'null') await syncPayment(pid);
      else await syncOrderPayments(code);
      order = (await load(code)) ?? order;
    } catch (e) {
      console.error('[pagos] no se pudo consultar Mercado Pago', code, e);
    }
  }

  return <OrderStatusView order={order} linkError={searchParams.error === 'link'} online={onlinePaymentsReady()} />;
}
