'use client';

import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';
import { useEffect, useRef } from 'react';

/**
 * EFECTO "HOJA QUE SE ABRE" DEL FOOTER
 * La sección que está justo arriba del footer (la anterior en el DOM, sea cual sea) queda fija con `sticky`
 * cuando su final toca el borde de abajo de la pantalla, y el footer sube por encima como una tarjeta.
 * Mientras sube, la sección de atrás se apaga y se achica un poco. Todo atado al scroll: es reversible.
 * Con "reducir movimiento" no hace nada (el footer aparece normal).
 *
 * Intensidad (ajustable acá y en las clases del <footer> en Footer.tsx):
 *  - BACK_OPACITY / BACK_SCALE: cómo queda la sección de atrás cuando el footer terminó de subir
 *  - radio y sombra: clases `motion-safe:rounded-t-*` y `motion-safe:shadow-*` del footer
 */
const BACK_OPACITY = 0.6;
const BACK_SCALE = 0.96;

export function FooterReveal({ className = '', children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const prevRef = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();
  // 0 = el footer asoma por abajo · 1 = el footer terminó de subir (final de la página)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });

  useEffect(() => {
    if (reduce) return;
    const prev = ref.current?.previousElementSibling as HTMLElement | null;
    if (!prev) return;
    // El hermano anterior suele ser el <main> de la página entera (template.tsx): ese es el que queda fijo
    // (sticky no cuesta nada), pero el oscurecido y el achicado van solo a su última sección, que es lo que
    // se ve en pantalla. Escalar el <main> entero (~13.000 px) es una capa enorme para la GPU del celular,
    // y además pisaría la animación de entrada de página, que anima opacidad y posición del <main>.
    const fx = (prev.tagName === 'MAIN' && (prev.lastElementChild as HTMLElement | null)) || prev;
    prevRef.current = fx;

    // se fija cuando su borde de abajo llega al de la pantalla (así se ve su parte final antes de quedar quieta).
    // Si es más baja que la pantalla, se fija arriba de todo.
    // Con --screen-h (alto de pantalla medido una sola vez al cargar, ver app/layout.tsx) y no 100svh ni
    // window.innerHeight: en Chrome de iPhone 100svh cambia cada vez que aparece o desaparece su barra, y como
    // el sticky va en el <main> entero, cada cambio movía toda la página en pleno scroll (saltos hacia el hero).
    // Solo se recalcula si cambia el alto de la sección misma.
    const place = () => {
      const h = prev.offsetHeight;
      prev.style.position = 'sticky';
      prev.style.top = `min(0px, calc(var(--screen-h, 100svh) - ${h}px))`;
      // se achica hacia el centro de lo que se ve en pantalla, no hacia el centro de toda la sección
      const hf = fx.offsetHeight;
      fx.style.transformOrigin = `50% max(${hf / 2}px, calc(${hf}px - var(--screen-h, 100svh) / 2))`;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(prev);

    return () => {
      ro.disconnect();
      for (const p of ['position', 'top']) prev.style.removeProperty(p);
      for (const p of ['transform-origin', 'transform', 'opacity', 'will-change']) fx.style.removeProperty(p);
      prevRef.current = null;
    };
  }, [reduce]);

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const prev = prevRef.current;
    if (!prev) return;
    const t = Math.min(1, Math.max(0, v));
    prev.style.willChange = t > 0 && t < 1 ? 'transform, opacity' : '';
    prev.style.opacity = String(1 - (1 - BACK_OPACITY) * t);
    prev.style.transform = t > 0 ? `scale(${1 - (1 - BACK_SCALE) * t})` : '';
  });

  return (
    <footer ref={ref} className={className}>
      {children}
    </footer>
  );
}
