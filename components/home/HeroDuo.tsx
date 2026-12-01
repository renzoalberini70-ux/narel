'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { scrollToSection } from '@/lib/scroll';
import { STORE_LOCATION } from '@/lib/location';

/**
 * HERO DE ENTRADA — "Dúo": dos fotos, una a la izquierda y otra a la derecha,
 * con NAREL, el texto y los botones centrados sobre la unión.
 *
 * - En todas las pantallas las fotos van lado a lado, mitad y mitad (grupo a la izquierda, buzo rojo a la derecha).
 * - En el celular cada mitad es angosta: la foto del grupo se encuadra en la chica y el chico del medio.
 * - Las fotos arrancan debajo del menú, así ninguna cabeza queda tapada por la barra.
 * - Ancho de NAREL y del texto acotado (~30% de la pantalla) para que no pise ninguna cara de la foto del grupo.
 */

const SRC = (name: string, ext: 'avif' | 'webp') => [640, 960, 1179].map((w) => `/images/hero/${name}-${w}.${ext} ${w}w`).join(', ');
// pantalla horizontal: cada foto ocupa media pantalla de ancho; vertical (celular): se ajusta por el alto (~80% del alto)
const SIZES = '(min-aspect-ratio: 1/1) 50vw, 80vh';

function Foto({ name, alt, className }: { name: string; alt: string; className: string }) {
  return (
    <picture className="absolute inset-0">
      <source type="image/avif" srcSet={SRC(name, 'avif')} sizes={SIZES} />
      <source type="image/webp" srcSet={SRC(name, 'webp')} sizes={SIZES} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/images/hero/${name}-960.webp`}
        alt={alt}
        width={1179}
        height={1478}
        fetchPriority="high"
        loading="eager"
        decoding="async"
        draggable={false}
        className={`absolute inset-0 h-full w-full select-none object-cover ${className}`}
      />
    </picture>
  );
}

export function HeroDuo() {
  const reduce = useReducedMotion();
  const { settings, promos } = useStore();
  const hasPromos = promos.some((p) => p.visible);
  const pct = Math.round(settings.transferDiscount * 100);

  const facts = [
    'Urban clothing',
    `${pct}% OFF por transferencia`,
    'Envíos a todo el país',
    `${STORE_LOCATION.street} · ${STORE_LOCATION.city}`,
  ];

  return (
    <section
      id="inicio"
      aria-label="Narel — urban clothing"
      className="hero-screen relative isolate -mt-[var(--nav-h)] overflow-hidden bg-void"
    >
      {/* ── las dos fotos: arriba/abajo en el celular, izquierda/derecha en la compu ── */}
      {/* las dos fotos lado a lado, subiendo por detrás del menú transparente */}
      <div className="absolute inset-0 -z-20 grid grid-cols-2">
        <div className="relative overflow-hidden">
          <Foto
            name="duo-izq"
            alt="Cuatro personas con camisas cuadrillé estampadas y baggies de Narel"
            className="object-[47%_0%] lg:object-[50%_0%]"
          />
        </div>
        <div className="relative overflow-hidden">
          <Foto name="duo-der" alt="Buzo rojo con arañas de strass y baggie negro con cruz" className="object-[50%_35%]" />
        </div>
      </div>

      {/* oscurecido: parejo sobre las dos fotos, más fuerte donde van los textos y fundido a negro abajo */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.5)_0px,rgba(0,0,0,0)_150px),radial-gradient(ellipse_70%_55%_at_50%_78%,rgba(0,0,0,0.55),rgba(0,0,0,0)_70%),linear-gradient(180deg,rgba(0,0,0,0.25),rgba(0,0,0,0.25)),linear-gradient(180deg,rgba(0,0,0,0)_calc(100%-160px),#000_100%)]"
      />

      {/* trazo decorativo sobre la foto de la derecha (como la línea de la referencia) */}
      <svg
        aria-hidden
        viewBox="0 0 240 320"
        fill="none"
        className="pointer-events-none absolute right-0 top-[calc(var(--nav-h)+48px)] -z-10 hidden w-[min(17vw,260px)] lg:block"
      >
        <motion.path
          d="M240 8 C 200 0, 190 40, 160 52 C 120 68, 80 40, 92 110 C 104 180, 150 210, 120 260 C 100 292, 60 300, 0 312"
          stroke="#ececee"
          strokeOpacity="0.8"
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 2, ease: EASE_SILK, delay: 0.6 }}
        />
      </svg>

      {/* ── textos centrados sobre la unión de las fotos ── */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-4 pb-6 text-center md:gap-5 lg:pb-[7vh]">
        <h1 className="w-[86%] max-w-[420px] overflow-hidden lg:w-[min(30vw,560px)] lg:max-w-none">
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

        <Rise delay={0.45}>
          <p className="mx-auto max-w-[340px] font-grotesk text-[15px] leading-relaxed text-silver-100 lg:max-w-[min(460px,32vw)] lg:text-[17px] lg:leading-[1.5]">
            Baggies, hoodies y camperas con bordado y estampa propia. Desde Santa Fe a todo el país.
          </p>
        </Rise>

        <Rise delay={0.55}>
          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 font-grotesk lg:gap-x-2 text-[11px] uppercase tracking-[0.08em] text-silver-200 lg:text-[12px] lg:tracking-[0.16em]">
            {facts.map((f, i) => (
              <li key={f} className="whitespace-nowrap">
                {/* separador solo en la compu (en el celular el renglón se corta y quedaría un punto suelto) */}
                {i > 0 && <span aria-hidden className="mr-2 hidden text-silver-500 lg:inline">·</span>}
                {f}
              </li>
            ))}
          </ul>
        </Rise>

        <Rise delay={0.7}>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => scrollToSection('catalogo')}
              className="flex items-center gap-2.5 whitespace-nowrap rounded-pill bg-bone px-6 py-4 font-grotesk text-[12px] font-bold uppercase tracking-[0.12em] text-void transition-transform duration-300 hover:-translate-y-0.5 lg:px-8 lg:text-[14px] lg:tracking-[0.14em]"
            >
              <CartIcon />
              Ver catálogo
            </button>
            {hasPromos && (
              <button
                type="button"
                onClick={() => scrollToSection('sector-2x1')}
                className="whitespace-nowrap rounded-pill border border-bone px-6 py-4 font-grotesk text-[12px] font-bold uppercase tracking-[0.12em] text-bone transition-colors duration-300 hover:bg-bone hover:text-void lg:px-8 lg:text-[14px] lg:tracking-[0.14em]"
              >
                Sector 2x1
              </button>
            )}
          </div>
        </Rise>
      </div>
    </section>
  );
}

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
      <path d="M3 4h2l2.4 10.2a1.5 1.5 0 0 0 1.5 1.1h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2" />
      <circle cx="9.5" cy="19.5" r="1.2" />
      <circle cx="17" cy="19.5" r="1.2" />
    </svg>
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
