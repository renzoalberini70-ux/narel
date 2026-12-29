import { readDb } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/session';
import { PageHeader } from '@/components/panel/ui';
import { DropClockCard } from '@/components/panel/DropClockCard';
import { HighlightsView } from '@/components/panel/HighlightsView';

export default async function DestacadosPage() {
  await requireAdmin();
  const db = await readDb();
  return (
    <>
      <PageHeader
        title="Destacados"
        subtitle="El reloj del próximo drop y las dos secciones grandes del inicio: el drop en video y el conjunto de la semana. Elegí el producto y, si querés, cambiá la foto y los textos."
      />
      <DropClockCard clock={db.home.content.clock} />
      <HighlightsView home={db.home} products={db.products} />
    </>
  );
}
