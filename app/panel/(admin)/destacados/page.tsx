import { readDb } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/session';
import { PageHeader } from '@/components/panel/ui';
import { HighlightsView } from '@/components/panel/HighlightsView';

export default async function DestacadosPage() {
  await requireAdmin();
  const db = await readDb();
  return (
    <>
      <PageHeader
        title="Destacados"
        subtitle="Las dos secciones grandes del inicio: el drop en video y el conjunto de la semana. Elegí el producto y, si querés, cambiá la foto y los textos."
      />
      <HighlightsView home={db.home} products={db.products} />
    </>
  );
}
