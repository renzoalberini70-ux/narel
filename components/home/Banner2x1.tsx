'use client';

import Image from '@/components/ui/SmartImage';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { useRef } from 'react';
import { formatARS } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { scrollToSection } from '@/lib/scroll';

/**
 * HERO DE ENTRADA — Banner 2x1
 * Todo el bloque es un único link interactivo → scroll suave a #sector-2x1.
 * - Entrada: la foto se "abre" con clip-path + zoom-out, el copy sube desde máscaras.
 * - Hover: spotlight que sigue al cursor, barrido de brillo cromado sobre la foto, zoom leve.
 * - Scroll: parallax (la foto baja más lento que la página y el copy se desvanece).
 */
export function Banner2x1() {
  const ref = useRef<HTMLElement>(null);
  const PROMOS = useStore().promos.filter((p) => p.visible);

  // parallax
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', '-30%']);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  // spotlight
  const mx = useMotionValue(50);
  const my = useMotionValue(40);
  const sx = useSpring(mx, { stiffness: 120, damping: 20 });
  const sy = useSpring(my, { stiffness: 120, damping: 20 });
  const spotlight = useMotionTemplate`radial-gradient(520px circle at ${sx}% ${sy}%, rgba(236,236,238,0.16), transparent 60%)`;

  const onMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 100);
    my.set(((e.clientY - r.top) / r.height) * 100);
  };

  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    scrollToSection('sector-2x1');
  };

  return (
    <section ref={ref} aria-label="Promoción 2x1" className="relative isolate overflow-hidden bg-void">
      <motion.a
        href="#sector-2x1"
        onClick={go}
        onPointerMove={onMove}
        initial="rest"
        whileHover="hover"
        animate="rest"
        aria-label="Ver los combos del Sector 2x1 — abonando en efectivo, transferencia o Mercado Pago"
        className="group relative block min-h-[calc(var(--screen-h,100svh)-var(--nav-h)-33px)] cursor-pointer focus-visible:outline-offset-[-4px]"
      >
        {/* ── fondo ambiental: la misma foto, desenfocada ── */}
        <motion.div data-touch-static style={{ y: imgY }} className="absolute inset-0 -z-20">
          {/* imagen chiquita ya desenfocada (1 KB): mismo look, cero costo de GPU */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/promo-2x1-blur.jpg" alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-b from-void/40 via-void/70 to-void" />
          <div className="absolute inset-0 bg-grid bg-grid-cell opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        </motion.div>

        {/* spotlight que sigue al cursor */}
        <motion.div
          aria-hidden
          style={{ background: spotlight }}
          className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        />

        <div className="mx-auto grid min-h-[inherit] max-w-[1400px] items-center gap-8 px-4 py-8 md:grid-cols-[minmax(0,auto)_1fr] md:gap-14 md:px-8 md:py-10">
          {/* ── la pieza 2x1 ── */}
          <motion.div
            data-touch-static
            style={{ y: imgY }}
            initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
            animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
            transition={{ duration: 1.3, ease: EASE_BRUTAL, delay: 0.35 }}
            className="chrome-border relative mx-auto aspect-[3/4] w-full max-w-[520px] overflow-hidden rounded-media md:h-[min(78svh,760px)] md:w-auto md:max-w-none"
          >
            <motion.div
              className="absolute inset-0"
              initial={{ scale: 1.25 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.8, ease: EASE_SILK, delay: 0.35 }}
            >
              <motion.div
                className="absolute inset-0"
                variants={{ rest: { scale: 1 }, hover: { scale: 1.045 } }}
                transition={{ duration: 0.9, ease: EASE_SILK }}
              >
                <Image
                  src="/images/promo-2x1.jpg"
                  alt="Dos baggys gris gastado con el texto 2X1 en cromo — abonando en efectivo, transferencia o Mercado Pago"
                  fill
                  priority
                  sizes="(min-width: 768px) 520px, 100vw"
                  className="object-cover"
                />
              </motion.div>
            </motion.div>

            <div className="scanlines absolute inset-0" />
            {/* barrido de luz al hover */}
            <motion.div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-sheen opacity-60"
              variants={{ rest: { x: '0%', opacity: 0 }, hover: { x: '400%', opacity: 1 } }}
              transition={{ duration: 1.1, ease: EASE_SILK }}
            />
            {/* esquinas técnicas */}
            {['left-3 top-3 border-l border-t', 'right-3 top-3 border-r border-t', 'left-3 bottom-3 border-l border-b', 'right-3 bottom-3 border-r border-b'].map(
              (c) => (
                <span key={c} aria-hidden className={`absolute h-5 w-5 border-bone/70 ${c}`} />
              ),
            )}
            <span className="absolute left-5 top-5 rounded-pill bg-void/80 px-3 py-1 font-grotesk text-micro uppercase text-silver-100">
              <span className="mr-2 inline-block h-1.5 w-1.5 animate-flicker rounded-full bg-bone align-middle" />
              Promo activa
            </span>
          </motion.div>

          {/* ── copy ── */}
          <motion.div data-touch-static style={{ y: copyY, opacity: fade }} className="relative pb-6 md:pb-0">
            <Line delay={0.7}>
              <p className="font-grotesk text-micro uppercase text-silver-300">
                Sector 2x1 — efectivo / transferencia / Mercado Pago: precio promocional
              </p>
            </Line>

            <h1 className="mt-4">
              <Line delay={0.8}>
                {/* wordmark NAREL (cromo) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/narel-wordmark-960.png"
                  srcSet="/brand/narel-wordmark-960.png 960w, /brand/narel-wordmark.png 1908w"
                  sizes="(min-width: 768px) 460px, 85vw"
                  alt="Narel"
                  width={1908}
                  height={391}
                  decoding="async"
                  className="block h-auto w-[min(100%,460px)] select-none"
                  draggable={false}
                />
              </Line>
              <Line delay={0.92}>
                <span className="mt-3 block font-sync text-[clamp(1.4rem,3.2vw,2.8rem)] font-bold uppercase leading-none">
                  Dos prendas.
                </span>
              </Line>
              <Line delay={1.02}>
                <span className="block font-sync text-[clamp(1.4rem,3.2vw,2.8rem)] font-bold uppercase leading-none text-silver-400">
                  Un solo precio.
                </span>
              </Line>
            </h1>

            {/* preview de los 3 combos */}
            <motion.ul
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1, delayChildren: 1.15 } } }}
              className="mt-8 divide-y divide-silver-800 border-y border-silver-800"
            >
              {PROMOS.map((p) => (
                <motion.li
                  key={p.id}
                  variants={{ hidden: { opacity: 0, x: -24 }, show: { opacity: 1, x: 0, transition: { ease: EASE_SILK, duration: 0.7 } } }}
                  className="flex items-baseline justify-between gap-4 py-3"
                >
                  <span className="font-grotesk text-label uppercase text-silver-200">
                    {p.qty} {p.title}
                  </span>
                  <span className="text-chrome font-sync text-lg font-bold md:text-2xl">{formatARS(p.total)}</span>
                </motion.li>
              ))}
            </motion.ul>

            <Line delay={1.5}>
              <span className="mt-8 inline-flex items-center gap-4 rounded-pill bg-chrome-x bg-chrome-wide px-7 py-4 font-grotesk text-label font-medium uppercase text-void shadow-chrome-inset transition-[background-position] duration-700 group-hover:bg-right">
                Entrar al sector 2x1
                <motion.span
                  aria-hidden
                  variants={{ rest: { y: 0 }, hover: { y: 4 } }}
                  transition={{ repeat: Infinity, repeatType: 'reverse', duration: 0.5 }}
                >
                  ↓
                </motion.span>
              </span>
            </Line>
          </motion.div>
        </div>

      </motion.a>
    </section>
  );
}

/** Línea de texto que sube desde detrás de una máscara. */
function Line({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <span className="block overflow-hidden pb-1">
      <motion.span
        className="block"
        initial={{ y: '110%' }}
        animate={{ y: '0%' }}
        transition={{ duration: 1, ease: EASE_BRUTAL, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}
