'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { Logo3D } from './Logo3D';
import { EASE_BRUTAL } from '@/lib/motion';
import { lockScroll } from '@/lib/scroll';

/** Tamaño del logo grande de la intro y del logo de la navbar (tiene que coincidir con Navbar). */
const BIG = 280;
const SLOT = 54;
/** La intro dura al menos esto (para que se vea) y como mucho esto (si la página tarda en cargar). */
const MIN_MS = 1300;
const MAX_MS = 3800;

/**
 * Intro al abrir la tienda: el logo 3D gira en grande sobre negro y, cuando la página termina de cargar,
 * vuela achicándose hasta su lugar en la navbar (que mientras tanto queda vacío: ver `data-intro`).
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
    document.body.style.overflow = 'hidden';
    lockScroll(true);

    let cancelled = false;
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === 'complete') resolve();
      else window.addEventListener('load', () => resolve(), { once: true });
    });
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

    (async () => {
      await Promise.race([Promise.all([loaded, wait(MIN_MS)]), wait(MAX_MS)]);
      if (cancelled) return;

      // a dónde volar: el hueco del logo en la navbar
      const slot = document.querySelector<HTMLElement>('[data-logo-slot]')?.getBoundingClientRect();
      const from = logoRef.current?.getBoundingClientRect();
      const end = () => {
        html.removeAttribute('data-intro');
        document.body.style.overflow = '';
        lockScroll(false);
        setDone(true);
      };
      if (!slot || !from || slot.width === 0) {
        await backdrop.start({ opacity: 0, transition: { duration: 0.5 } });
        return end();
      }
      const dx = slot.left + slot.width / 2 - (from.left + from.width / 2);
      const dy = slot.top + slot.height / 2 - (from.top + from.height / 2);
      await Promise.all([
        logo.start({ x: dx, y: dy, scale: SLOT / BIG, transition: { duration: 1, ease: EASE_BRUTAL } }),
        backdrop.start({ opacity: 0, transition: { duration: 0.8, delay: 0.25, ease: 'easeOut' } }),
      ]);
      if (!cancelled) end();
    })();

    return () => {
      cancelled = true;
      html.removeAttribute('data-intro');
      document.body.style.overflow = '';
      lockScroll(false);
    };
  }, [logo, backdrop]);

  if (done) return null;

  return (
    <div aria-hidden className="intro-failsafe pointer-events-none fixed inset-0 z-[80] motion-reduce:hidden">
      <motion.div animate={backdrop} initial={{ opacity: 1 }} className="absolute inset-0 bg-void">
        {/* resplandor cromado detrás del logo */}
        <span className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(217,217,221,0.12)_0%,transparent_65%)]" />
      </motion.div>
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.div ref={logoRef} animate={logo} initial={{ x: 0, y: 0, scale: 1 }} className="will-change-transform">
          <Logo3D size={BIG} />
        </motion.div>
      </div>
    </div>
  );
}
