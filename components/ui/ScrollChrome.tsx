'use client';

import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'framer-motion';
import { useState } from 'react';
import { scrollToY } from '@/lib/scroll';
import { EASE_SILK } from '@/lib/motion';

/**
 * Detalles de scroll de toda la tienda:
 *  - barra de progreso cromada arriba de todo (cuánto falta de la página)
 *  - botón "volver arriba" que aparece después de bajar un poco
 */
export function ScrollChrome() {
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 220, damping: 34, mass: 0.3 });
  const [showTop, setShowTop] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => setShowTop(y > 1400));

  return (
    <>
      <motion.div
        aria-hidden
        style={{ scaleX: progress }}
        className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2px] origin-left bg-chrome-x shadow-[0_0_8px_rgba(236,236,238,0.45)]"
      />
      <AnimatePresence>
        {showTop && (
          <motion.button
            key="top"
            onClick={() => scrollToY(0)}
            aria-label="Volver arriba"
            data-floating
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            transition={{ duration: 0.4, ease: EASE_SILK }}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.92 }}
            className="fixed bottom-5 left-5 z-[75] hidden h-11 w-11 md:grid place-items-center rounded-full border border-silver-700 bg-void/85 text-bone backdrop-blur-sm transition-colors hover:border-bone"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
