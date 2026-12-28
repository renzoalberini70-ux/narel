import { requireSuperadmin } from '@/lib/admin/session';
import { readDb, readStudioPhotos } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { LookbookToggle } from '@/components/panel/LookbookToggle';
import { StudioPhotosView } from '@/components/panel/StudioPhotosView';

export default async function LookbookPage() {
  await requireSuperadmin(); // solo superadmins: al dueño le da "no encontrado"
  const [db, photos] = await Promise.all([readDb(), readStudioPhotos()]);
  return (
    <>
      <PageHeader
        title="Lookbook"
        subtitle="Las fotos que pasan de costado en el inicio. El nombre que le pongas a cada una sale sobre la foto; el orden es el de acá."
      />
      <LookbookToggle on={db.home.lookbook} count={photos.lookbook.length} />
      <StudioPhotosView section="lookbook" photos={photos.lookbook} />
    </>
  );
}
