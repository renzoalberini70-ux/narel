import type { Metadata, Viewport } from 'next';
import { Russo_One, Space_Grotesk, Syncopate } from 'next/font/google';
import './globals.css';

// Letra de marca (títulos de la tienda): angular, tipo wordmark NAREL
const brand = Russo_One({ weight: '400', subsets: ['latin'], variable: '--font-brand', display: 'swap' });
const sync = Syncopate({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-sync', display: 'swap' });
const grotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-grotesk', display: 'swap' });

export const metadata: Metadata = {
  // dominio público (en Cloudflare sale de .env.cloudflare): base de los links absolutos de las vistas previas
  ...(process.env.NEXT_PUBLIC_SITE_URL ? { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL) } : {}),
  title: 'Narel — Urban Clothing',
  description:
    'De Santa Fe Capital al mundo. Menos humo y más calidad: te ofrecemos los mejores precios en todo lo que buscás. Pilcha, tattoos, piercings y barbería. No existe otro lugar igual.',
  icons: { icon: '/brand/narel-mark.png' },
};

export const viewport: Viewport = { themeColor: '#000000' };

/** Raíz común: fuentes y detección de equipos lentos. La tienda y el panel tienen su propio layout. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${brand.variable} ${sync.variable} ${grotesk.variable}`} suppressHydrationWarning>
      <head>
        {/* detecta equipos de pocos recursos antes de pintar → activa el modo liviano */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var n=navigator,c=n.connection||{};if((n.hardwareConcurrency&&n.hardwareConcurrency<=4)||(n.deviceMemory&&n.deviceMemory<=4)||c.saveData||/2g/.test(c.effectiveType||''))document.documentElement.setAttribute('data-lite','')}catch(e){}`,
          }}
        />
        {/* alto de pantalla FIJO (--screen-h, en px): se mide una vez al cargar y solo se vuelve a medir si cambia
            el ANCHO (rotar el celular). Chrome de iPhone no distingue svh/lvh: sus 100vh/100svh cambian cada vez
            que muestra u oculta su barra al scrollear, y eso hacía cambiar el alto del hero en pleno scroll. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var d=document.documentElement,w=-1,f=function(){if(innerWidth!==w){w=innerWidth;d.style.setProperty('--screen-h',innerHeight+'px')}};f();addEventListener('resize',f)}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
