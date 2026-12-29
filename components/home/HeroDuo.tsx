'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { scrollToSection } from '@/lib/scroll';
import { STORE_LOCATION } from '@/lib/location';

/**
 * HERO DE ENTRADA: una foto de campaña panorámica a todo el ancho,
 * con NAREL, el texto y los botones centrados abajo (sobre el hueco entre los dos grupos de la foto).
 *
 * - La foto arranca debajo del menú: los textos que trae arriba (STREETWEAR CULTURE…) no quedan tapados por la barra.
 * - Compu / tablet: la panorámica (campana-*), entra casi entera (es 16:9).
 * - Celular (< 640 px): otra foto, vertical (movil-*), a pantalla completa; el navegador baja solo esa.
 *   Prioridad: que se vean las personas → NAREL más chico y sin el renglón de datos, para tapar lo menos posible.
 * (Antes: dos fotos lado a lado, duo-izq / duo-der en public/images/hero.)
 */

const srcset = (name: string, widths: number[], ext: 'avif' | 'webp') => widths.map((w) => `/images/hero/${name}-${w}.${ext} ${w}w`).join(', ');
const MOVIL = { name: 'movil', widths: [480, 720, 941], media: '(max-width: 639px)', sizes: '100vw' };
// horizontal: todo el ancho; tablet vertical: se ajusta por el alto (16:9 → ~178% del alto)
const PC = { name: 'campana', widths: [640, 960, 1280, 1672], sizes: '(min-aspect-ratio: 1/1) 100vw, 178vh' };

function Foto({ alt, className }: { alt: string; className: string }) {
  return (
    <picture className="absolute inset-0">
      <source media={MOVIL.media} type="image/avif" srcSet={srcset(MOVIL.name, MOVIL.widths, 'avif')} sizes={MOVIL.sizes} />
      <source media={MOVIL.media} type="image/webp" srcSet={srcset(MOVIL.name, MOVIL.widths, 'webp')} sizes={MOVIL.sizes} />
      <source type="image/avif" srcSet={srcset(PC.name, PC.widths, 'avif')} sizes={PC.sizes} />
      <source type="image/webp" srcSet={srcset(PC.name, PC.widths, 'webp')} sizes={PC.sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/images/hero/${PC.name}-1280.webp`}
        alt={alt}
        width={1672}
        height={941}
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
      {/* ── la foto, desde abajo del menú hasta el final del hero (vertical en el celular, panorámica en la compu) ── */}
      <div className="absolute inset-x-0 bottom-0 top-[var(--nav-h)] -z-20 overflow-hidden">
        <Foto
          alt="Grupo con buzos negros con capucha y baggies negros bordados, y una pareja con baggies de jean gastado, en la calle un día de lluvia"
          // celular: anclada abajo, así en pantallas petisas (barra de Safari) se recorta el cielo y no las caras del grupo
          className="object-[50%_100%] sm:object-[30%_50%] lg:object-center"
        />
      </div>

      {/* oscurecido: parejo sobre las dos fotos, más fuerte donde van los textos y fundido a negro abajo */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.5)_0px,rgba(0,0,0,0)_150px),radial-gradient(ellipse_70%_55%_at_50%_78%,rgba(0,0,0,0.55),rgba(0,0,0,0)_70%),linear-gradient(180deg,rgba(0,0,0,0.25),rgba(0,0,0,0.25)),linear-gradient(180deg,rgba(0,0,0,0)_calc(100%-160px),#000_100%)]"
      />

      {/* ── textos centrados sobre la unión de las fotos ── */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-4 pb-6 text-center md:gap-5 lg:pb-[7vh]">
        <h1 className="w-[66%] max-w-[420px] overflow-hidden sm:w-[86%] lg:w-[min(30vw,560px)] lg:max-w-none">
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

        <Rise delay={0.35}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/narel-lema-tilde.svg"
            alt="Acá no vestimos tibios"
            width={2630}
            height={384}
            draggable={false}
            className="-mt-2 mx-auto block h-auto w-[min(100%,480px)] lg:-mt-3 select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] lg:w-[min(38vw,700px)]"
          />
        </Rise>

        <Rise delay={0.45}>
          <p className="mx-auto max-w-[360px] text-pretty font-grotesk text-[14px] leading-relaxed text-silver-100 sm:max-w-[520px] sm:text-[15px] lg:max-w-[min(620px,44vw)] lg:text-[17px] lg:leading-[1.5]">
            De Santa Fe Capital al mundo. Menos humo y más calidad: te ofrecemos los mejores precios en todo lo que buscás. Pilcha, tattoos, piercings y barbería. No existe otro lugar igual.
          </p>
        </Rise>

        <Rise delay={0.55}>
          <ul className="hidden flex-wrap sm:flex justify-center gap-x-4 gap-y-1 font-grotesk lg:gap-x-2 text-[11px] uppercase tracking-[0.08em] text-silver-200 lg:text-[12px] lg:tracking-[0.16em]">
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
