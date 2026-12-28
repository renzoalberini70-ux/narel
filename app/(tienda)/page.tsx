// Banner2x1 era el hero anterior: queda en components/home por si se vuelve a él
import { HeroDuo } from '@/components/home/HeroDuo'; // antes: HeroMonumental (components/home/HeroMonumental.tsx)
import { PromoSector } from '@/components/home/PromoSector';
import { FeaturedSet } from '@/components/home/FeaturedSet';
import { VideoDrop } from '@/components/home/VideoDrop';
import { Lookbook } from '@/components/home/Lookbook';
import { Location } from '@/components/home/Location';
import { Catalog } from '@/components/product/Catalog';
import { InstagramFeed } from '@/components/home/InstagramFeed';
import { Studio } from '@/components/home/Studio';
import { getStorefront, getStudioPhotos } from '@/lib/db';

/** Las secciones se prenden / apagan desde el panel → Secciones. */
export default async function Home() {
  const [{ home, promos }, studio] = await Promise.all([getStorefront(), getStudioPhotos()]);
  const hasPromos = promos.some((p) => p.visible);
  return (
    <>
      {/* 1. Entrada: hero Monumental (foto + wordmark gigante). Se apaga desde el panel → Secciones */}
      {home.banner && <HeroDuo />}
      {/* 2. El llamador: combos (solo efectivo / transferencia) */}
      {home.promos && hasPromos && <PromoSector />}
      {/* 3. Drop destacado en video */}
      {home.videoDrop && <VideoDrop />}
      {/* 4. Conjunto destacado */}
      {home.featuredSet && <FeaturedSet />}
      {/* 5. Catálogo con doble precio, badges y carrito */}
      {home.catalog && <Catalog />}
      {/* 6. Lookbook horizontal (fotos y on/off desde el panel → Lookbook) */}
      {home.lookbook && studio.lookbook.length > 0 && <Lookbook photos={studio.lookbook} />}
      {/* 6b. Ubicación del local (datos en lib/location.ts) */}
      <Location />
      {/* 7. Instagram */}
      {home.instagram && <InstagramFeed />}
      {/* 8. Tatuajes y piercings · Barbería (mismo local; fotos desde el panel → Fotos del estudio) */}
      <Studio photos={studio} />
    </>
  );
}
