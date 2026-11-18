import type { Metadata } from 'next';
import { Anton, IBM_Plex_Mono } from 'next/font/google';
import { ToastProvider } from '@/components/panel/client';

const display = Anton({ weight: '400', subsets: ['latin'], variable: '--font-display', display: 'swap' });
const mono = IBM_Plex_Mono({ weight: ['400', '500'], subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'Panel — Narel',
  robots: { index: false, follow: false },
};

export default function PanelRoot({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} ${mono.variable} min-h-screen bg-paper font-grotesk text-coal [color-scheme:light] selection:bg-coal selection:text-paper`}>
      <ToastProvider>{children}</ToastProvider>
    </div>
  );
}
