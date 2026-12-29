'use client';

import Image from '@/components/ui/SmartImage';
import { motion, useAnimationControls, useInView, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { formatARS, type Promo } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { Tilt } from '@/components/ui/Tilt';
import { FILTER_EVENT } from '@/components/product/Catalog';
import { scrollToSection } from '@/lib/scroll';

/**
 * EL LLAMADOR — Sector 2x1 / Combos promocionales.
 * Destino del banner de entrada. Tres promos enormes; la de baggies manda (ocupa 2 filas en desktop).
 * La condición de pago (efectivo / transferencia) está en 3 lugares: header, cinta y cada tarjeta.
 */
export function PromoSector() {
  const ref = useRef<HTMLElement>(null);
  const flash = useAnimationControls();
  const PROMOS = useStore().promos.filter((p) => p.visible);

  // cuando llegás desde el banner, una línea de cromo barre el header
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onArrive = () =>
      flash.start({ x: ['-100%', '100%'], opacity: [0, 1, 0], transition: { duration: 1.4, ease: EASE_SILK, delay: 0.5 } });
    el.addEventListener('narel:arrive', onArrive);
    return () => el.removeEventListener('narel:arrive', onArrive);
  }, [flash]);

  const [main, ...rest] = PROMOS;
  if (!main) return null;

  return (
    <section id="sector-2x1" ref={ref} aria-labelledby="sector-2x1-title" className="relative overflow-hidden bg-void pb-10 pt-10 md:pb-14 md:pt-14">
      {/* línea de llegada */}
      <motion.span
        aria-hidden
        animate={flash}
        initial={{ opacity: 0 }}
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-hairline-x"
      />

      <div className="mx-auto max-w-[1400px] px-4 md:px-8">
        {/* sin título visible: después del hero arranca directo la cinta y los combos (el título queda para lectores de pantalla) */}
        <h2 id="sector-2x1-title" className="sr-only">Sector 2x1</h2>

        {/* cinta de condición — imposible no verla */}
        <PaymentRibbon />

        {/* grilla de promos */}
        {/* la segunda fila solo existe con 3 combos o más: con 2 quedaba reservada y vacía */}
        <div className={`mt-10 grid gap-4 md:gap-5 ${rest.length > 0 ? 'md:grid-cols-2' : ''} ${rest.length > 1 ? 'md:grid-rows-2' : ''}`}>
          <PromoCard promo={main} index={0} total={PROMOS.length} featured className={rest.length > 1 ? 'md:row-span-2' : ''} />
          {rest.map((p, i) => (
            <PromoCard key={p.id} promo={p} index={i + 1} total={PROMOS.length} />
          ))}
        </div>

        <p className="mt-6 font-grotesk text-micro uppercase text-silver-500">
          * Precios por combo de 2 unidades. No acumulable con el descuento por transferencia del catálogo. Hasta agotar stock.
        </p>
      </div>
    </section>
  );
}

function PaymentRibbon() {
  const items = Array.from({ length: 8 }, () => 'Solo efectivo / transferencia');
  return (
    <div className="relative -rotate-1 overflow-hidden bg-chrome-x bg-chrome-wide py-3 text-void shadow-chrome-glow">
      <div className="flex w-max animate-marquee-fast">
        {[0, 1].map((d) => (
          <ul key={d} aria-hidden={d === 1} className="flex shrink-0">
            {items.map((t, i) => (
              <li key={i} className="flex items-center gap-5 px-5 font-sync text-sm font-bold uppercase md:text-base">
                {t}
                <span className="font-brand uppercase text-xl font-normal">✦</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

/** Portada del combo. Con más fotos cargadas, van pasando con un fundido mientras la tarjeta está en pantalla. */
function PromoPhotos({ promo, delay }: { promo: Promo; delay: number }) {
  const photos = [promo.image, ...(promo.gallery ?? [])];
  const n = photos.length;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduce = useReducedMotion();
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState(false); // las demás fotos recién se descargan cuando la tarjeta se ve

  useEffect(() => {
    if (!inView || reduce || n < 2) return;
    setSeen(true);
    let every: ReturnType<typeof setInterval>;
    // cada tarjeta arranca un poco después que la anterior, así no cambian todas juntas
    const first = setTimeout(() => {
      every = setInterval(() => setAt((i) => (i + 1) % n), 4500);
    }, delay);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [inView, reduce, n, delay]);

  return (
    <div ref={ref} className="absolute inset-0 opacity-55 grayscale-[30%] transition-[transform,opacity] duration-[1.2s] ease-silk group-hover:scale-110 group-hover:opacity-75">
      {(seen ? photos : photos.slice(0, 1)).map((src, i) => (
        <Image
          key={src}
          src={src}
          alt=""
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          style={{ objectPosition: i === 0 ? promo.imagePosition : undefined }}
          className={`object-cover transition-opacity duration-1000 ${i === at % n ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
    </div>
  );
}

function PromoCard({
  promo,
  index,
  total,
  featured = false,
  className = '',
}: {
  promo: Promo;
  index: number;
  total: number;
  featured?: boolean;
  className?: string;
}) {
  const unit = promo.total / promo.qty;

  return (
    <motion.div
      // en táctil (data-touch-static) solo hace el fundido: el desplazamiento y el recorte se ven como tirones al scrollear
      data-touch-static
      initial={{ opacity: 0, y: 60, clipPath: 'inset(12% 0% 0% 0%)' }}
      whileInView={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 1, ease: EASE_BRUTAL, delay: index * 0.12 }}
      className={className}
    >
      <Tilt max={featured ? 5 : 7} className="h-full">
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new CustomEvent(FILTER_EVENT, { detail: `promo:${promo.id}` }));
            scrollToSection('catalogo');
          }}
          className={`chrome-border group relative flex h-full w-full flex-col text-left justify-between overflow-hidden rounded-media bg-carbon p-6 md:p-8 ${
            featured ? 'min-h-[560px] md:min-h-[720px]' : 'min-h-[340px]'
          }`}
        >
          {/* foto */}
          <PromoPhotos promo={promo} delay={index * 900} />
          <div className="absolute inset-0 bg-gradient-to-t from-void via-void/60 to-void/10" />
          <div className="scanlines absolute inset-0" />

          {/* top */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <span className="font-grotesk text-micro uppercase text-silver-300">
              Combo {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
            <span className="rounded-pill border border-bone/70 bg-void/70 px-3 py-1.5 font-grotesk text-micro font-bold uppercase text-bone">
              Efectivo · Transf.
            </span>
          </div>

          {/* bottom */}
          <div className="relative z-10">
            <p className="font-grotesk text-label uppercase text-silver-300">{promo.kicker}</p>
            <h3 className="mt-2 flex items-baseline gap-3 leading-none">
              <span className="text-chrome font-brand uppercase text-7xl md:text-8xl">{promo.qty}</span>
              <span className={`font-sync font-bold uppercase ${featured ? 'text-3xl md:text-5xl' : 'text-2xl md:text-3xl'}`}>
                {promo.title}
              </span>
            </h3>

            <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-silver-700 pt-5">
              <div>
                <span className="block font-grotesk text-micro uppercase text-silver-400">Precio del combo</span>
                <span
                  className={`text-chrome text-chrome--animated block font-sync font-bold leading-none ${
                    featured ? 'text-[clamp(3rem,7vw,6rem)]' : 'text-[clamp(2.4rem,4.5vw,4rem)]'
                  }`}
                >
                  {formatARS(promo.total)}
                </span>
                <span className="mt-2 block font-grotesk text-label uppercase text-silver-300">
                  = {formatARS(unit)} c/u
                </span>
              </div>

              <span className="inline-flex items-center gap-3 rounded-pill bg-bone px-5 py-3 font-grotesk text-label font-medium uppercase text-void transition-transform duration-500 ease-silk group-hover:-translate-y-1">
                Armar combo
                <span className="transition-transform duration-500 ease-silk group-hover:translate-x-1">→</span>
              </span>
            </div>
          </div>
        </button>
      </Tilt>
    </motion.div>
  );
}
