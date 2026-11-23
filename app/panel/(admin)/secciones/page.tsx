import { readDb } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { SectionsView } from '@/components/panel/SectionsView';

export default async function SeccionesPage() {
  const db = await readDb();
  const counts = Object.fromEntries(db.categories.map((c) => [c.id, db.products.filter((p) => p.category === c.id).length]));
  return (
    <>
      <PageHeader title="Secciones" subtitle="Qué se ve en la tienda: las categorías del catálogo y los combos del Sector 2x1." />
      <SectionsView categories={db.categories} counts={counts} promos={db.promos} />
    </>
  );
}
