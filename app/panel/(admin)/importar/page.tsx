import { readDb } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { ImportView } from '@/components/panel/products/ImportView';

export default async function ImportarPage() {
  const db = await readDb();
  const products = db.products.map((p) => ({ id: p.id, name: p.name, variant: p.variant, category: p.category, price: p.price, sizeGroups: p.sizeGroups, stock: p.stock, description: p.description, details: p.details, promoId: p.promoId }));
  return (
    <>
      <PageHeader
        title="Importar stock"
        subtitle={
          <>
            Copiá las filas de tu Excel (con la fila de títulos) y pegalas acá, o subí el archivo guardado como <strong>CSV</strong>. Antes de guardar vas a ver
            exactamente qué cambia.
          </>
        }
      />
      <ImportView products={products} categories={db.categories} promos={db.promos} />
    </>
  );
}
