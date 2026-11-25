import { Banner2x1 } from '@/components/home/Banner2x1';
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
      {/* 1. Entrada: banner 2x1 clickeable → scroll a #sector-2x1 */}
      {home.banner && hasPromos && home.promos && <Banner2x1 />}
      {/* 2. El llamador: combos (solo efectivo / transferencia) */}
      {home.promos && hasPromos && <PromoSector />}
      {/* 3. Drop destacado en video */}
      {home.videoDrop && <VideoDrop />}
      {/* 4. Conjunto destacado */}
      {home.featuredSet && <FeaturedSet />}
      {/* 5. Catálogo con doble precio, badges y carrito */}
      {home.catalog && <Catalog />}
      {/* 6. Lookbook horizontal */}
      {home.lookbook && <Lookbook />}
      {/* 6b. Ubicación del local (datos en lib/location.ts) */}
      <Location />
      {/* 7. Instagram */}
      {home.instagram && <InstagramFeed />}
      {/* 8. Tatuajes y piercings · Barbería (mismo local; fotos desde el panel → Fotos del estudio) */}
      <Studio photos={studio} />
    </>
  );
}
