import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isPublished, readDb } from '@/lib/db';
import { PageHeader, btn } from '@/components/panel/ui';
import { ProductForm } from '@/components/panel/products/ProductForm';

export default async function EditarProductoPage({ params }: { params: { id: string } }) {
  const db = await readDb();
  const product = db.products.find((p) => p.id === params.id);
  if (!product) notFound();
  return (
    <>
      <PageHeader
        title={product.name}
        subtitle={product.variant}
        actions={<Link href="/panel/productos" className={btn.outline}>← Productos</Link>}
      />
      <ProductForm
        key={product.updatedAt}
        product={product}
        categories={db.categories}
        promos={db.promos}
        allProducts={db.products.map((p) => ({ id: p.id, name: p.name, variant: p.variant, image: p.images[0] }))}
        settings={{ transferDiscount: db.settings.transferDiscount, newDays: db.settings.newDays, maxInstallments: db.settings.maxInstallments }}
        published={isPublished(product, db)}
      />
    </>
  );
}
