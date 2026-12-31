'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { scrollToSection } from '@/lib/scroll';
import { STORE_LOCATION } from '@/lib/location';

/**
 * HERO DE ENTRADA — "Monumental" (réplica de heros-narel/hero-monumental.png).
 *
 * - Ocupa exactamente una pantalla (debajo de la barra de anuncios; sube por detrás del menú,
 *   que arriba de todo es transparente). Clase .hero-screen en globals.css (svh con fallback vh).
 * - Foto de fondo: <picture> con AVIF/WebP de 1200 a 3200 px (public/images/hero, calidad 85-90),
 *   sin next/image ni recompresión, sin zoom, parallax ni filtros.
 * - Encuadre automático: se mide dónde empieza el wordmark y se corre la foto para que el mentón
 *   de la chica quede siempre por encima de las letras (y se vea lo máximo posible del brazo).
 * - Wordmark NAREL en SVG vectorial (public/brand/narel-wordmark.svg): bordes nítidos a cualquier tamaño.
 */

// Puntos de la foto original (1200 × 1600 px) que importan para el encuadre
const FOTO = { w: 1200, h: 1600, menton: 650 };
const AIRE_SOBRE_LETRAS = 16; // px entre el mentón y el borde de arriba de NAREL

const SRC = (ext: 'avif' | 'webp') => [1200, 1920, 2560, 3200].map((w) => `/images/hero/narel-hero-${w}.${ext} ${w}w`).join(', ');
// en pantallas verticales (celular) la foto se ajusta por el alto: mide 3/4 del alto de pantalla de ancho
const SIZES = '(max-aspect-ratio: 3/4) 75vh, 100vw';
// useLayoutEffect en el navegador (encuadra antes de pintar), useEffect en el servidor (sin aviso)
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function HeroMonumental() {
  const reduce = useReducedMotion();
  const { settings, promos } = useStore();
  const hasPromos = promos.some((p) => p.visible);
  const pct = Math.round(settings.transferDiscount * 100);

  const sectionRef = useRef<HTMLElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const wordmarkRef = useRef<HTMLHeadingElement>(null);

  // encuadre: corre la foto para que ninguna cara quede debajo de NAREL
  useIsoLayoutEffect(() => {
    const sec = sectionRef.current;
    const img = imgRef.current;
    const wm = wordmarkRef.current;
    if (!sec || !img || !wm) return;
    const fit = () => {
      const W = sec.clientWidth;
      const H = sec.clientHeight;
      const s = Math.max(W / FOTO.w, H / FOTO.h); // escala de object-fit: cover
      const letrasArriba = wm.getBoundingClientRect().top - sec.getBoundingClientRect().top;
      const y = Math.min(0, Math.max(H - FOTO.h * s, letrasArriba - AIRE_SOBRE_LETRAS - FOTO.menton * s));
      img.style.objectPosition = `${W < 768 ? 58 : 50}% ${Math.round(y)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(sec);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, []);

  const facts = [
    'Urban clothing',
    `${pct}% OFF por transferencia o Mercado Pago`,
    'Envíos a todo el país',
    `${STORE_LOCATION.street} · ${STORE_LOCATION.city}`,
  ];

  return (
    <section
      ref={sectionRef}
      id="inicio"
      aria-label="Narel — urban clothing"
      className="hero-screen relative isolate -mt-[var(--nav-h)] flex flex-col justify-end overflow-hidden bg-void"
    >
      {/* ── foto de fondo: original en máxima calidad, sin transformaciones ── */}
      <picture className="absolute inset-0 -z-20">
        <source type="image/avif" srcSet={SRC('avif')} sizes={SIZES} />
        <source type="image/webp" srcSet={SRC('webp')} sizes={SIZES} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src="/images/hero/narel-hero-1920.webp"
          alt="Dos personas con hoodies Thorn de Narel"
          width={FOTO.w}
          height={FOTO.h}
          fetchPriority="high"
          loading="eager"
          decoding="async"
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover object-[58%_25%] md:object-[50%_33%]"
        />
      </picture>
      {/* oscurecido suave: apenas arriba (para leer el menú) y hasta 60% abajo (para los textos) */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.35)_0px,rgba(0,0,0,0)_140px),linear-gradient(180deg,rgba(0,0,0,0)_35%,rgba(0,0,0,0.6)_100%),linear-gradient(180deg,rgba(0,0,0,0)_calc(100%-180px),#000_100%)]"
      />

      {/* mismo ancho y márgenes que el menú de arriba */}
      {/* en la compu todo el contenido va al 80% (como el navegador con zoom al 80%): letras, botones y márgenes */}
      <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-5 px-4 pb-6 md:gap-7 md:px-8 md:pb-10 md:[zoom:0.8]">
        {/* texto + botones (en el celular van debajo de NAREL) */}
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-10">
          <Rise delay={0.45}>
            <p className="max-w-[460px] font-grotesk text-[15px] leading-relaxed text-silver-100 md:text-[18px] md:leading-[1.5]">
              Baggys, hoodies y camperas con bordado y estampa propia. Desde Santa Fe a todo el país.
            </p>
          </Rise>
          <Rise delay={0.6}>
            <div className={`grid gap-3 md:flex ${hasPromos ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <button
                type="button"
                onClick={() => scrollToSection('catalogo')}
                className="whitespace-nowrap rounded-pill bg-bone px-4 py-4 font-grotesk text-[12px] font-bold uppercase tracking-[0.12em] text-void transition-transform duration-300 hover:-translate-y-0.5 md:px-[30px] md:py-[18px] md:text-[14px] md:tracking-[0.14em]"
              >
                Ver catálogo
              </button>
              {hasPromos && (
                <button
                  type="button"
                  onClick={() => scrollToSection('sector-2x1')}
                  className="whitespace-nowrap rounded-pill border border-bone px-4 py-4 font-grotesk text-[12px] font-bold uppercase tracking-[0.12em] text-bone transition-colors duration-300 hover:bg-bone hover:text-void md:px-[30px] md:py-[18px] md:text-[14px] md:tracking-[0.14em]"
                >
                  Sector 2x1
                </button>
              )}
            </div>
          </Rise>
        </div>

        {/* NAREL de borde a borde (vectorial). En el celular va primero. */}
        <h1 ref={wordmarkRef} className="order-first mx-auto w-[90%] overflow-hidden md:order-none md:w-[84%]">
          <motion.span
            className="block"
            initial={reduce ? false : { y: '105%' }}
            animate={{ y: '0%' }}
            transition={{ duration: 1.1, ease: EASE_BRUTAL, delay: 0.15 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/narel-wordmark.svg"
              alt="Narel"
              width={1908}
              height={391}
              fetchPriority="high"
              draggable={false}
              className="block h-auto w-full select-none"
            />
          </motion.span>
        </h1>

        {/* datos: 2×2 en el celular, repartidos de punta a punta en la compu */}
        <Rise delay={0.75}>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-2 font-grotesk text-[10px] uppercase tracking-[0.06em] text-silver-200 md:flex md:justify-between md:text-[12px] md:tracking-[0.2em]">
            {facts.map((f, i) => (
              <li key={f} className={`whitespace-nowrap ${i % 2 ? 'text-right md:text-left' : ''}`}>
                {f}
              </li>
            ))}
          </ul>
        </Rise>
      </div>
    </section>
  );
}

/** Bloque que aparece subiendo apenas, con fundido (al terminar no queda ninguna transformación). */
function Rise({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: EASE_SILK, delay }}
    >
      {children}
    </motion.div>
  );
}
