import { Banner2x1 } from '@/components/home/Banner2x1';
import { PromoSector } from '@/components/home/PromoSector';
import { Lookbook } from '@/components/home/Lookbook';
import { Catalog } from '@/components/product/Catalog';

export default function Home() {
  return (
    <>
      {/* 1. Entrada: banner 2x1 clickeable → scroll a #sector-2x1 */}
      <Banner2x1 />
      {/* 2. El llamador: 3 combos (solo efectivo / transferencia) */}
      <PromoSector />
      {/* 3. Catálogo con doble precio */}
      <Catalog />
      {/* 4. Lookbook horizontal */}
      <Lookbook />
    </>
  );
}
