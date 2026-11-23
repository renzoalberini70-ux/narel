import type { Metadata } from 'next';
import { IBM_Plex_Mono } from 'next/font/google';
import { ToastProvider } from '@/components/panel/client';

// Títulos en Syncopate y logo en gótica (las de la tienda, cargadas en el layout raíz) + mono para códigos y números.
const mono = IBM_Plex_Mono({ weight: ['400', '500'], subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'Panel — Narel',
  robots: { index: false, follow: false },
};

export default function PanelRoot({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${mono.variable} panel-root min-h-screen bg-canvas font-grotesk text-fg [color-scheme:dark] selection:bg-fg selection:text-canvas`}>
      {/* grilla técnica muy tenue de fondo, como guiño a la tienda */}
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-grid bg-grid-cell opacity-40 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
      <div className="relative">
        <ToastProvider>{children}</ToastProvider>
      </div>
    </div>
  );
}
