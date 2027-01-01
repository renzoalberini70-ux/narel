import { readDb } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { OrderForm, type ProductLite } from '@/components/panel/orders/OrderForm';

export default async function NuevoPedidoPage() {
  const db = await readDb();
  const products: ProductLite[] = db.products.map((p) => ({
    id: p.id, name: p.name, variant: p.variant, price: p.price, sizeGroups: p.sizeGroups, stock: p.stock, category: p.category, promoId: p.promoId, image: p.images[0],
  }));
  return (
    <>
      <PageHeader title="Nuevo pedido" subtitle="Para ventas por WhatsApp, Instagram o en el local. Si lo cargás como pagado o entregado, descuenta el stock en el momento." />
      <OrderForm products={products} promos={db.promos} mix={db.mix} promosOn={db.home.promos} shippingMethods={db.settings.shippingMethods} transferDiscount={db.settings.transferDiscount} freeShippingFrom={db.settings.freeShippingFrom} />
    </>
  );
}
