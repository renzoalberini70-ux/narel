import { readDb } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { ProductForm } from '@/components/panel/products/ProductForm';
import { setCandidates } from '@/lib/store-types';

export default async function NuevoProductoPage() {
  const db = await readDb();
  return (
    <>
      <PageHeader title="Nuevo producto" />
      <ProductForm
        categories={db.categories}
        promos={db.promos}
        allProducts={setCandidates(db.products, db.categories)}
        settings={{ transferDiscount: db.settings.transferDiscount, newDays: db.settings.newDays, maxInstallments: db.settings.maxInstallments }}
        published={false}
      />
    </>
  );
}
