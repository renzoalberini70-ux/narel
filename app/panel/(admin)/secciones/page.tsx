import { readDb } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { SectionsView } from '@/components/panel/SectionsView';

export default async function SeccionesPage() {
  const db = await readDb();
  const counts = Object.fromEntries(db.categories.map((c) => [c.id, db.products.filter((p) => p.category === c.id).length]));
  const products = db.products.map((p) => ({ id: p.id, label: `${p.name} · ${p.variant}`, hasVideo: !!p.videos?.length, isSet: p.sizeGroups.length > 1 || !!p.includes?.length }));
  return (
    <>
      <PageHeader title="Secciones" subtitle="Qué se ve en la tienda: categorías del catálogo, bloques de la página de inicio y los combos del Sector 2x1." />
      <SectionsView categories={db.categories} counts={counts} home={db.home} promos={db.promos} products={products} />
    </>
  );
}
