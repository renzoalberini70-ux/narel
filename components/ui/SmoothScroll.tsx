'use client';

import Lenis from 'lenis';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

/**
 * Scroll suave con inercia (Lenis) — solo en computadora con mouse/trackpad.
 * En celulares queda el scroll nativo (ya tiene inercia y es más fluido que cualquier simulación).
 * Se apaga si el sistema pide menos movimiento o en el modo liviano (equipos de pocos recursos).
 * Los contenedores con scroll propio (carrito, modales) llevan data-lenis-prevent.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const html = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (reduce || !finePointer || html.hasAttribute('data-lite')) return;

    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95, smoothWheel: true });
    window.__lenis = lenis;
    let frame = requestAnimationFrame(function loop(t) {
      lenis.raf(t);
      frame = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
      delete window.__lenis;
    };
  }, []);

  // al cambiar de página, arrancar arriba sin animación
  useEffect(() => {
    if (!window.location.hash) window.__lenis?.scrollTo(0, { immediate: true });
  }, [pathname]);

  return null;
}
