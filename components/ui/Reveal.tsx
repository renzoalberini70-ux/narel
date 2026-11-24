'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';

/** Scroll reveal genérico (fade + subida). */
export function Reveal({
  children,
  className,
  delay = 0,
  as = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-12% 0px' }}
      transition={{ duration: 0.9, ease: EASE_SILK, delay }}
    >
      {children}
    </M>
  );
}

/**
 * Texto que sube desde detrás de una máscara al entrar en pantalla (y baja al salir).
 * Observa su propio contenedor (que no se mueve): si se observara el texto desplazado,
 * el navegador nunca lo daría por visible porque arranca recortado por overflow-hidden.
 */
export function MaskText({ children, className = '', delay = 0, duration = 1 }: { children: React.ReactNode; className?: string; delay?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { amount: 0.1 });
  return (
    <span ref={ref} className="block">
      <motion.span
        className={className}
        initial={{ y: '110%' }}
        animate={{ y: inView ? '0%' : '110%' }}
        transition={{ duration, ease: EASE_BRUTAL, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}
