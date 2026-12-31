'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { scrollToSection } from '@/lib/scroll';
import { STORE_LOCATION } from '@/lib/location';

/**
 * HERO DE ENTRADA: NAREL cromado con alas, sobre el grupo encapuchado entre humo, y adornos de metal en las esquinas.
 *
 * Está armado por piezas (no es una sola imagen) para verse completo en cualquier pantalla:
 * - los adornos van anclados a cada esquina y se achican en el celular: nunca se cortan
 * - NAREL y las alas son vectores (narel-hero.svg): nítidos a cualquier tamaño
 * - el fondo (humo-*) se recorta sin que importe, porque no lleva nada pegado
 * Las medidas van en cqw / cqh: % del ancho y del alto del propio hero.
 * (Antes: foto de campaña a todo el ancho; las fotos siguen en public/images/hero: campana-*, movil-*.)
 */

const HERO = '/images/hero';

/** Pieza cromada decorativa. */
function Cromo({ name, w, h, className, style }: { name: string; w: number; h: number; className: string; style?: React.CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${HERO}/cromo-${name}.webp`} alt="" width={w} height={h} draggable={false} decoding="async" className={`absolute h-auto max-w-none select-none ${className}`} style={style} />;
}
const Estrella = ({ left, top, width }: { left: string; top: string; width: string }) => <Cromo name="estrella" w={250} h={275} className="" style={{ left, top, width }} />;

/** Una esquina: el mismo adorno espejado, con sus estrellas en la posición del diseño. */
function Esquina({ at, flip, children }: { at: string; flip: string; children: React.ReactNode }) {
  return (
    <div className={`absolute aspect-[282/238] w-[min(36cqw,38cqh)] ${at}`}>
      <Cromo name="punta" w={705} h={595} className={`inset-0 w-full ${flip}`} />
      {children}
    </div>
  );
}

export function HeroDuo() {
  const reduce = useReducedMotion();
  const { settings, promos } = useStore();
  const hasPromos = promos.some((p) => p.visible);
  const facts = [
    'Urban clothing',
    `${Math.round(settings.transferDiscount * 100)}% OFF por transferencia o Mercado Pago`,
    'Envíos a todo el país',
    `${STORE_LOCATION.street} · ${STORE_LOCATION.city}`,
  ];

  return (
    <section
      id="inicio"
      aria-label="Narel — urban clothing"
      className="hero-screen relative isolate -mt-[var(--nav-h)] overflow-hidden bg-void"
    >
      {/* todo el diseño va desde abajo del menú hasta el final del hero */}
      <div className="absolute inset-x-0 bottom-0 top-[var(--nav-h)] overflow-hidden [container-type:size]">
        <picture>
          <source type="image/avif" srcSet={`${HERO}/humo-960.avif 960w, ${HERO}/humo-1920.avif 1920w`} sizes="(max-aspect-ratio: 1/1) 150vh, 100vw" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${HERO}/humo-1920.webp`}
            srcSet={`${HERO}/humo-960.webp 960w, ${HERO}/humo-1920.webp 1920w`}
            sizes="(max-aspect-ratio: 1/1) 150vh, 100vw"
            alt=""
            width={1920}
            height={1280}
            fetchPriority="high"
            decoding="async"
            draggable={false}
            className="absolute inset-0 h-full w-full select-none object-cover object-[50%_25%]"
          />
        </picture>
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-void" />

        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, ease: EASE_SILK, delay: 0.25 }}
        >
          <Esquina at="left-[2cqw] top-[3.5cqh]" flip="">
            <Cromo name="sol" w={245} h={245} className="left-[62%] top-[29%] w-[35%]" />
          </Esquina>
          <Esquina at="right-[2cqw] top-[3.5cqh]" flip="-scale-x-100">
            <Estrella left="-27%" top="2%" width="34%" />
            <Estrella left="12%" top="40%" width="16%" />
          </Esquina>
          <Esquina at="bottom-[3.5cqh] left-[2cqw]" flip="-scale-y-100">
            <Estrella left="70%" top="44%" width="15%" />
            <Estrella left="93%" top="54%" width="32%" />
          </Esquina>
          <Esquina at="bottom-[3.5cqh] right-[2cqw]" flip="-scale-100">
            <Estrella left="13%" top="44%" width="15%" />
          </Esquina>
          <Cromo name="estrella" w={250} h={275} className="left-[8.5cqw] top-[43cqh] hidden w-[min(6.5cqw,9cqh)] sm:block" />
          <Cromo name="cometa" w={470} h={200} className="right-[4cqw] top-[43cqh] hidden w-[min(13cqw,23cqh)] sm:block" />
        </motion.div>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-4 sm:gap-[clamp(14px,3.2cqh,32px)]">
          <motion.h1
            className="w-[min(74cqw,70cqh)] sm:w-[min(50cqw,70cqh)]"
            initial={reduce ? false : { opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.1, ease: EASE_BRUTAL, delay: 0.15 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/narel-hero.svg" alt="Narel" width={1600} height={721} fetchPriority="high" draggable={false} className="block h-auto w-full select-none" />
          </motion.h1>

          <Rise delay={0.35}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/narel-lema-tilde.svg"
              alt="Acá no vestimos tibios"
              width={2630}
              height={384}
              draggable={false}
              className="mx-auto block h-auto w-[min(86cqw,480px)] select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] sm:w-[min(62cqw,68cqh,760px)]"
            />
          </Rise>

          <Rise delay={0.5}>
            <ul className="mx-auto hidden max-w-[56cqw] flex-wrap justify-center gap-x-4 gap-y-1 font-grotesk text-[11px] uppercase tracking-[0.08em] text-silver-200 sm:flex xl:max-w-none xl:gap-x-2 xl:text-[12px] xl:tracking-[0.16em]">
              {facts.map((t, i) => (
                <li key={t} className="whitespace-nowrap">
                  {/* separador solo en la compu (más angosto, el renglón se corta y quedaría un punto suelto) */}
                  {i > 0 && <span aria-hidden className="mr-2 hidden text-silver-500 xl:inline">·</span>}
                  {t}
                </li>
              ))}
            </ul>
          </Rise>

          <Rise delay={0.6}>
            <div className="flex items-center justify-center gap-2 min-[360px]:gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('catalogo')}
                className="flex items-center gap-2.5 whitespace-nowrap rounded-pill bg-bone px-5 py-4 min-[360px]:px-6 font-grotesk text-[12px] font-bold uppercase tracking-[0.12em] text-void transition-transform duration-300 hover:-translate-y-0.5 lg:px-8 lg:text-[14px] lg:tracking-[0.14em]"
              >
                <CartIcon />
                Ver catálogo
              </button>
              {hasPromos && (
                <button
                  type="button"
                  onClick={() => scrollToSection('sector-2x1')}
                  className="whitespace-nowrap rounded-pill border border-bone bg-void/40 px-5 py-4 min-[360px]:px-6 font-grotesk text-[12px] font-bold uppercase tracking-[0.12em] text-bone transition-colors duration-300 hover:bg-bone hover:text-void lg:px-8 lg:text-[14px] lg:tracking-[0.14em]"
                >
                  Sector 2x1
                </button>
              )}
            </div>
          </Rise>
        </div>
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
