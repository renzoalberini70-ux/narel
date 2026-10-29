import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Syncopate, UnifrakturMaguntia } from 'next/font/google';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CartProvider } from '@/lib/cart';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { WhatsAppFloat } from '@/components/ui/WhatsAppFloat';
import './globals.css';

const gothic = UnifrakturMaguntia({ weight: '400', subsets: ['latin'], variable: '--font-gothic', display: 'swap' });
const sync = Syncopate({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-sync', display: 'swap' });
const grotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-grotesk', display: 'swap' });

export const metadata: Metadata = {
  title: 'Narel — Urban Clothing',
  description: 'Baggies, hoodies y camperas. Sector 2x1 abonando en efectivo o transferencia.',
  icons: { icon: '/brand/narel-mark.png' },
};

export const viewport: Viewport = { themeColor: '#000000' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${gothic.variable} ${sync.variable} ${grotesk.variable}`}>
      <body className="grain">
        <CartProvider>
          <Header />
          {children}
          <Footer />
          <CartDrawer />
          <WhatsAppFloat />
        </CartProvider>
      </body>
    </html>
  );
}
