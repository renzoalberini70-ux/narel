import { Banner2x1 } from '@/components/home/Banner2x1';
import { PromoSector } from '@/components/home/PromoSector';
import { FeaturedSet } from '@/components/home/FeaturedSet';
import { VideoDrop } from '@/components/home/VideoDrop';
import { Lookbook } from '@/components/home/Lookbook';
import { Catalog } from '@/components/product/Catalog';
import { InstagramFeed } from '@/components/home/InstagramFeed';

export default function Home() {
  return (
    <>
      {/* 1. Entrada: banner 2x1 clickeable → scroll a #sector-2x1 */}
      <Banner2x1 />
      {/* 2. El llamador: 3 combos (solo efectivo / transferencia) */}
      <PromoSector />
      {/* 3. Drop destacado en video */}
      <VideoDrop />
      {/* 4. Conjunto destacado */}
      <FeaturedSet />
      {/* 5. Catálogo con doble precio, badges y carrito */}
      <Catalog />
      {/* 6. Lookbook horizontal */}
      <Lookbook />
      {/* 7. Instagram @narel_local */}
      <InstagramFeed />
    </>
  );
}
