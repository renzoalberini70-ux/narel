// Banner2x1 era el hero anterior: queda en components/home por si se vuelve a él
import { HeroDuo } from '@/components/home/HeroDuo'; // antes: HeroMonumental (components/home/HeroMonumental.tsx)
import { PromoSector } from '@/components/home/PromoSector';
import { ComboBuilder } from '@/components/home/ComboBuilder';
import { FeaturedSet } from '@/components/home/FeaturedSet';
import { VideoDrop } from '@/components/home/VideoDrop';
import { DropClock } from '@/components/drop/DropClock';
import { newDropClock } from '@/lib/drop-clock';
import { Lookbook } from '@/components/home/Lookbook';
import { Location } from '@/components/home/Location';
import { Catalog } from '@/components/product/Catalog';
import { InstagramFeed } from '@/components/home/InstagramFeed';
import { Studio } from '@/components/home/Studio';
import { getStorefront, getStudioPhotos } from '@/lib/db';

/** Las secciones se prenden / apagan desde el panel → Secciones. */
export default async function Home() {
  const [{ home, promos, products }, studio] = await Promise.all([getStorefront(), getStudioPhotos()]);
  // DROP_CLOCK_DEMO=1 (solo en .env.local) muestra un reloj de ejemplo, con fotos del catálogo, si todavía no hay uno guardado
  const clock = home.content.clock ?? (process.env.DROP_CLOCK_DEMO ? { ...newDropClock(), enabled: true, photos: products.slice(0, 6).map((p) => p.images[0]) } : undefined);
  const hasPromos = promos.some((p) => p.visible);
  return (
    <>
      {/* 1. Entrada: hero Monumental (foto + wordmark gigante). Se apaga desde el panel → Secciones */}
      {home.banner && <HeroDuo />}
      {/* 2. El llamador: combos (solo efectivo / transferencia / Mercado Pago) */}
      {home.promos && hasPromos && <PromoSector />}
      {/* 2b. "Armá tu combo": 1 Boxy + 1 Bermuda (se apaga desde el panel → Secciones; sin stock no aparece) */}
      <ComboBuilder />
      {/* Reloj "Drop en proceso" (panel → Destacados) */}
      {clock?.enabled && <DropClock config={clock} />}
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
