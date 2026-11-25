import type { Metadata } from 'next';
import { StudioBook } from '@/components/studio/StudioBook';
import { getStudioPhotos } from '@/lib/db';

export const metadata: Metadata = {
  title: 'Narel Barber — Book de cortes',
  description: 'Cortes, fades, diseños y barba de Narel Barber, en el mismo local de Narel.',
};

export default async function BarberiaBookPage() {
  const photos = await getStudioPhotos();
  return <StudioBook section="barberia" photos={photos.barberia} />;
}
