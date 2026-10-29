import type { Transition, Variants } from 'framer-motion';

// Curvas compartidas — mismas que en tailwind.config (brutal / silk)
export const EASE_BRUTAL = [0.76, 0, 0.24, 1] as const;
export const EASE_SILK = [0.22, 1, 0.36, 1] as const;

export const spring: Transition = { type: 'spring', stiffness: 260, damping: 24, mass: 0.6 };

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 40, filter: 'blur(8px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.9, ease: EASE_SILK },
  },
};

export const stagger = (staggerChildren = 0.08, delayChildren = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren, delayChildren } },
});

/** Reveal tipo "cortina": el contenido sube desde detrás de una máscara. */
export const maskUp: Variants = {
  hidden: { y: '110%' },
  show: { y: '0%', transition: { duration: 1, ease: EASE_BRUTAL } },
};
