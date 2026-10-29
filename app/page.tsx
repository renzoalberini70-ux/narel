import { Banner2x1 } from '@/components/home/Banner2x1';
import { PromoSector } from '@/components/home/PromoSector';
import { FeaturedSet } from '@/components/home/FeaturedSet';
import { Lookbook } from '@/components/home/Lookbook';
import { Catalog } from '@/components/product/Catalog';

export default function Home() {
  return (
    <>
      {/* 1. Entrada: banner 2x1 clickeable → scroll a #sector-2x1 */}
      <Banner2x1 />
      {/* 2. El llamador: 3 combos (solo efectivo / transferencia) */}
      <PromoSector />
      {/* 3. Conjunto destacado */}
      <FeaturedSet />
      {/* 4. Catálogo con doble precio, badges y carrito */}
      <Catalog />
      {/* 5. Lookbook horizontal */}
      <Lookbook />
    </>
  );
}
