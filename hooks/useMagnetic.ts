'use client';

import { useMotionValue, useSpring, type MotionValue } from 'framer-motion';
import { useCallback, useRef } from 'react';

/**
 * Efecto magnético: el elemento "persigue" al cursor dentro de su caja.
 * strength = cuánto se desplaza (0.3 = 30% de la distancia al centro).
 */
export function useMagnetic<T extends HTMLElement>(strength = 0.3) {
  const ref = useRef<T>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x: MotionValue<number> = useSpring(mx, { stiffness: 220, damping: 18, mass: 0.4 });
  const y: MotionValue<number> = useSpring(my, { stiffness: 220, damping: 18, mass: 0.4 });

  const onPointerMove = useCallback(
    (e: React.PointerEvent<T>) => {
      if (e.pointerType !== 'mouse' || !ref.current) return;
      const r = ref.current.getBoundingClientRect();
      mx.set((e.clientX - (r.left + r.width / 2)) * strength);
      my.set((e.clientY - (r.top + r.height / 2)) * strength);
    },
    [mx, my, strength],
  );

  const onPointerLeave = useCallback(() => {
    mx.set(0);
    my.set(0);
  }, [mx, my]);

  return { ref, x, y, onPointerMove, onPointerLeave };
}
