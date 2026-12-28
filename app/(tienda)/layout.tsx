import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CartProvider } from '@/lib/cart';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { WhatsAppFloat } from '@/components/ui/WhatsAppFloat';
import { OffscreenPauser } from '@/components/perf/OffscreenPauser';
import { SmoothScroll } from '@/components/ui/SmoothScroll';
import { ScrollChrome } from '@/components/ui/ScrollChrome';
import { StoreProvider } from '@/lib/store-context';
import { getStorefront, getStudioPhotos } from '@/lib/db';
import { LogoIntro } from '@/components/brand/LogoIntro';
import { onlinePaymentsReady } from '@/lib/payments/gateway';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [store, photos] = await Promise.all([getStorefront(), getStudioPhotos()]);
  // un lookbook sin fotos no se muestra: así tampoco queda el link en el menú
  const data = photos.lookbook.length > 0 ? store : { ...store, home: { ...store.home, lookbook: false } };
  return (
    <div className="grain">
      <StoreProvider data={data} onlinePayments={onlinePaymentsReady()}>
        <CartProvider>
          <Header />
          {children}
          <Footer />
          <CartDrawer />
          <WhatsAppFloat />
          <OffscreenPauser />
          <SmoothScroll />
          <ScrollChrome />
          <LogoIntro />
        </CartProvider>
      </StoreProvider>
    </div>
  );
}
