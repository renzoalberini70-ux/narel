import { readDb } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/session';
import { PageHeader } from '@/components/panel/ui';
import { SectionsView } from '@/components/panel/SectionsView';

export default async function SeccionesPage() {
  const { isSuper } = await requireAdmin();
  const db = await readDb();
  const counts = Object.fromEntries(db.categories.map((c) => [c.id, db.products.filter((p) => p.category === c.id).length]));
  return (
    <>
      <PageHeader
        title="Secciones"
        subtitle={isSuper ? 'Qué se ve en la tienda: el Sector 2x1, las categorías del catálogo y los combos.' : 'Qué se ve en la tienda: el Sector 2x1 con sus fotos y las categorías del catálogo.'}
      />
      {/* las fotos de los combos las editan todos; precio y textos, solo un superadmin */}
      <SectionsView categories={db.categories} counts={counts} promoPhotos={db.promos} promos={isSuper ? db.promos : null} mix={isSuper ? db.mix : undefined} promosOn={db.home.promos} />
    </>
  );
}
