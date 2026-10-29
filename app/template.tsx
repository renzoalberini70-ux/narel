'use client';

import { motion } from 'framer-motion';
import { EASE_BRUTAL } from '@/lib/motion';

/**
 * Transición entre páginas (App Router re-monta template.tsx en cada navegación).
 * Una persiana negra con filo cromado barre la pantalla y el contenido entra con blur.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[70] origin-top bg-void"
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 0.9, ease: EASE_BRUTAL }}
      >
        <div className="absolute inset-x-0 bottom-0 h-px bg-hairline-x" />
      </motion.div>
      <motion.main
        initial={{ opacity: 0, filter: 'blur(10px)' }}
        animate={{ opacity: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.8, delay: 0.25, ease: EASE_BRUTAL }}
      >
        {children}
      </motion.main>
    </>
  );
}
