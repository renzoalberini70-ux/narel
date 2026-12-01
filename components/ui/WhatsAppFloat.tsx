'use client';

import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store-context';

export function WhatsAppIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.84 9.84 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48a.92.92 0 0 0-.67.31c-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.02 2.57.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.29Z" />
    </svg>
  );
}

/**
 * CTA flotante de WhatsApp. En el inicio se esconde mientras se ve el hero (tapaba la fila de
 * datos de abajo) y aparece apenas se baja un poco; en el resto de las páginas está siempre.
 */
export function WhatsAppFloat() {
  const { wa, settings } = useStore();
  const home = usePathname() === '/';
  const { scrollY } = useScroll();
  const [pastHero, setPastHero] = useState(false);
  const check = (y: number) => setPastHero(y > window.innerHeight * 0.35);
  useMotionValueEvent(scrollY, 'change', check);
  useEffect(() => check(window.scrollY), []);
  const show = !home || pastHero;
  return (
    <motion.a
      href={wa('¡Hola Narel! Quería hacer una consulta.')}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Escribinos por WhatsApp al ${settings.whatsappDisplay}`}
      initial={{ opacity: 0, y: 30 }}
      animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
      transition={{ delay: show && !home ? 1.6 : 0, duration: 0.5 }}
      aria-hidden={!show}
      tabIndex={show ? undefined : -1}
      style={{ pointerEvents: show ? 'auto' : 'none' }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      data-floating
      className="group fixed bottom-5 right-5 z-[75] flex items-center gap-3"
    >
      <span className="hidden rounded-pill border border-silver-700 bg-void px-4 py-2 font-grotesk text-label uppercase text-bone transition-colors group-hover:border-bone sm:block">
        Escribinos
      </span>
      <span className="relative grid h-14 w-14 place-items-center rounded-full bg-chrome text-void shadow-chrome-glow">
        <span className="absolute inset-0 animate-pulse-ring rounded-full border border-bone" />
        <WhatsAppIcon className="h-7 w-7" />
      </span>
    </motion.a>
  );
}
