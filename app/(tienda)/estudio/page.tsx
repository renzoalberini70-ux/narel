import type { Metadata } from 'next';
import { StudioBook } from '@/components/studio/StudioBook';
import { getStudioPhotos } from '@/lib/db';

export const metadata: Metadata = {
  title: 'Tatuajes & Piercings — Book · Maldito Duende en Narel',
  description: 'Trabajos de tatuaje (realismo, black & grey, lettering, color) y piercings del estudio Maldito Duende, en el local de Narel.',
};

export default async function EstudioBookPage() {
  const photos = await getStudioPhotos();
  return <StudioBook section="estudio" photos={photos.estudio} />;
}
