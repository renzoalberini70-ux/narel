import { requireSuperadmin } from '@/lib/admin/session';
import { readStudioPhotos } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { StudioPhotosView } from '@/components/panel/StudioPhotosView';
import { STUDIO_INFO, isStudioSection } from '@/lib/studio';

export default async function EstudioPage({ searchParams }: { searchParams: { s?: string } }) {
  await requireSuperadmin(); // solo superadmins: al dueño le da "no encontrado"
  const photos = await readStudioPhotos();
  const section = isStudioSection(searchParams.s) ? searchParams.s : 'estudio';
  return (
    <>
      <PageHeader
        title="Fotos del estudio"
        subtitle={
          <>
            Las fotos del <strong className="text-fg">book</strong> de cada sector. Las primeras 4 se ven también en la página de inicio; todas aparecen en{' '}
            <a href={STUDIO_INFO[section].href} target="_blank" rel="noopener noreferrer" className="text-fg underline underline-offset-4">
              narel{STUDIO_INFO[section].href} ↗
            </a>
            .
          </>
        }
      />
      <StudioPhotosView key={section} section={section} photos={photos[section]} counts={{ estudio: photos.estudio.length, barberia: photos.barberia.length }} />
    </>
  );
}
