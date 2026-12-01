'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { Logo3D } from './Logo3D';

/** Tamaño del logo grande de la intro y del logo de la navbar (tiene que coincidir con Navbar). */
const BIG = 280;
const SLOT = 52;
/** La intro dura al menos esto (para que se vea) y como mucho esto (si la página tarda en cargar). */
const MIN_MS = 1300;
const MAX_MS = 3800;
/** Vuelo hasta la navbar: arranca rápido y se posa suave. */
const FLY = { duration: 1.05, ease: [0.65, 0, 0.15, 1] as const };

/** Teclas que mueven la página: se ignoran mientras dura la intro. */
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);

/** Pone el giro de `el` en el mismo punto que el de `ref` (mismas keyframes y duración). */
function syncSpin(el: Element | null, ref: Element | null) {
  const a = el?.getAnimations?.()[0];
  const b = ref?.getAnimations?.()[0];
  if (a && b && b.currentTime != null) a.currentTime = b.currentTime;
}

/**
 * Intro al abrir la tienda: el logo 3D gira en grande sobre negro y, cuando la página termina de cargar,
 * vuela achicándose hasta su lugar en la navbar (que mientras tanto queda vacío: ver `data-intro`).
 *
 * Para que el relevo sea invisible, el logo grande es una copia exacta del de la navbar:
 *  - misma perspectiva a escala (600px a 52px ⇒ proporcional a 280px)
 *  - mismo punto del giro (se sincroniza la animación CSS de la navbar con la de la intro)
 *  - no se esconde la barra de scroll (sacarla / volver a ponerla corría toda la página)
 *
 * Solo en la carga completa de la pestaña: navegar dentro de la tienda no la repite.
 * Viene en el HTML del servidor para tapar la página desde el primer cuadro; si el JS fallara,
 * una animación CSS la saca sola a los pocos segundos (`intro-failsafe` en globals.css).
 */
export function LogoIntro() {
  const [done, setDone] = useState(false);
  const logo = useAnimationControls();
  const backdrop = useAnimationControls();
  const logoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDone(true);
      return;
    }
    html.setAttribute('data-intro', '');
    // sin scroll mientras dura: se atajan rueda / touch / teclas en captura, antes de que lleguen a Lenis.
    // (lenis.stop() o overflow:hidden esconden la barra de scroll y al volver corren toda la página)
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const blockKeys = (e: KeyboardEvent) => SCROLL_KEYS.has(e.key) && block(e);
    const opts = { passive: false, capture: true };
    window.addEventListener('wheel', block, opts);
    window.addEventListener('touchmove', block, opts);
    window.addEventListener('keydown', blockKeys, opts);
    const release = () => {
      window.removeEventListener('wheel', block, opts);
      window.removeEventListener('touchmove', block, opts);
      window.removeEventListener('keydown', blockKeys, opts);
    };

    let cancelled = false;
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === 'complete') resolve();
      else window.addEventListener('load', () => resolve(), { once: true });
    });
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const end = () => {
      html.removeAttribute('data-intro');
      release();
      setDone(true);
    };

    (async () => {
      await Promise.race([Promise.all([loaded, wait(MIN_MS)]), wait(MAX_MS)]);
      if (cancelled) return;

      // la navbar tiene un logo para celular y otro para compu: se usa el que está visible
      const slotSpin = Array.from(document.querySelectorAll<HTMLElement>('[data-logo-slot] [data-logo-spin]')).find(
        (el) => (el.parentElement?.getBoundingClientRect().width ?? 0) > 0,
      );
      const slot = slotSpin?.parentElement?.getBoundingClientRect();
      const from = logoRef.current?.querySelector('[data-logo-spin]')?.parentElement?.getBoundingClientRect();
      if (!slotSpin || !slot || !from) {
        await backdrop.start({ opacity: 0, transition: { duration: 0.5 } });
        return end();
      }

      // el logo de la navbar (oculto) gira desde ya al mismo compás que el de la intro
      syncSpin(slotSpin, logoRef.current?.querySelector('[data-logo-spin]') ?? null);

      const dx = slot.left + slot.width / 2 - (from.left + from.width / 2);
      const dy = slot.top + slot.height / 2 - (from.top + from.height / 2);
      await Promise.all([
        logo.start({ x: dx, y: dy, scale: slot.width / from.width, transition: FLY }),
        backdrop.start({ opacity: 0, transition: { duration: 0.7, delay: 0.3, ease: [0.4, 0, 0.2, 1] } }),
      ]);
      if (cancelled) return;
      // relevo: se muestra el de la navbar (mismo lugar, tamaño y giro) y recién después se saca la intro
      syncSpin(slotSpin, logoRef.current?.querySelector('[data-logo-spin]') ?? null);
      html.removeAttribute('data-intro');
      requestAnimationFrame(() => requestAnimationFrame(() => !cancelled && end()));
    })();

    return () => {
      cancelled = true;
      html.removeAttribute('data-intro');
      release();
    };
  }, [logo, backdrop]);

  if (done) return null;

  return (
    <div aria-hidden className="intro-failsafe fixed inset-0 z-[80] motion-reduce:hidden">
      <motion.div animate={backdrop} initial={{ opacity: 1 }} className="absolute inset-0 bg-void">
        {/* resplandor cromado detrás del logo */}
        <span className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(217,217,221,0.12)_0%,transparent_65%)]" />
      </motion.div>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <motion.div ref={logoRef} animate={logo} initial={{ x: 0, y: 0, scale: 1 }} className="flex origin-center will-change-transform">
          <Logo3D size={BIG} perspective={(600 * BIG) / SLOT} />
        </motion.div>
      </div>
    </div>
  );
}
