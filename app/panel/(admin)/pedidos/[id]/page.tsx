import { notFound } from 'next/navigation';
import { readDb } from '@/lib/db';
import { ORDER_STATUS_LABEL } from '@/lib/store-types';
import { PageHeader } from '@/components/panel/ui';
import { OrderForm, type ProductLite } from '@/components/panel/orders/OrderForm';

export default async function EditarPedidoPage({ params }: { params: { id: string } }) {
  const db = await readDb();
  const order = db.orders.find((o) => o.id === params.id);
  if (!order) notFound();
  const products: ProductLite[] = db.products.map((p) => ({
    id: p.id, name: p.name, variant: p.variant, price: p.price, sizeGroups: p.sizeGroups, stock: p.stock, category: p.category, promoId: p.promoId, image: p.images[0],
  }));
  return (
    <>
      <PageHeader
        title={`Pedido ${order.code}`}
        subtitle={
          <>
            Estado: <strong>{ORDER_STATUS_LABEL[order.status]}</strong>.
            {order.stockApplied && ' El stock ya está descontado: si cambiás las prendas, se ajusta solo.'}
          </>
        }
      />
      <OrderForm order={order} products={products} promos={db.promos} mix={db.mix} promosOn={db.home.promos} shippingMethods={db.settings.shippingMethods} transferDiscount={db.settings.transferDiscount} freeShippingFrom={db.settings.freeShippingFrom} />
    </>
  );
}
