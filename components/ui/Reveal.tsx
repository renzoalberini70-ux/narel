'use client';

import { motion } from 'framer-motion';
import { EASE_SILK } from '@/lib/motion';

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
      viewport={{ once: false, margin: '-12% 0px' }}
      transition={{ duration: 0.9, ease: EASE_SILK, delay }}
    >
      {children}
    </M>
  );
}
