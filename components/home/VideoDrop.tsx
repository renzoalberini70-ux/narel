'use client';

import Link from 'next/link';
import { FixedPrice } from '@/components/product/FixedPrice';
import { motion, useInView } from 'framer-motion';
import { useRef, useState } from 'react';
import { discountLabel, formatARS, installmentValue, transferPrice } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { useCart } from '@/lib/cart';
import { EASE_BRUTAL } from '@/lib/motion';
import { VideoCycler } from '@/components/ui/VideoCycler';
import { Badges } from '@/components/product/Badges';
import { HOME_DEFAULTS, dropKicker } from '@/lib/store-types';
import { SizePicker, sizeLabel } from '@/components/product/SizePicker';

/**
 * DROP DESTACADO EN VIDEO — mismo peso que el conjunto semanal, pero protagonizado por los videos.
 * Video vertical grande con marco técnico (barras, esquinas, scanlines) que va pasando de un clip al otro,
 * fondo con grilla + halo plateado + haz de luz, y compra directa sin salir de la home.
 */
export function VideoDrop() {
  const { getById, home, settings } = useStore();
  const p = getById(home.videoDropId);
  const discount = settings.transferDiscount;
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const { add } = useCart();
  // La entrada se dispara cuando la SECCIÓN entra en pantalla. Antes cada elemento esperaba verse a sí mismo,
  // pero arranca recortado (clip-path / overflow) y el navegador nunca lo daba por visible: quedaba en negro.
  const sectionRef = useRef<HTMLElement>(null);
  const shown = useInView(sectionRef, { amount: 0.15 });
  // fotos / videos propios del drop (panel → Destacados); si no hay, los videos del producto
  const custom = home.content.drop.media ?? [];
  if (!p || (!custom.length && !p.videos?.length)) return null;
  const media = custom.length
    ? { sources: custom.map((m) => m.url), kinds: custom.map((m) => m.type), posters: [] as string[] }
    : { sources: p.videos ?? [], kinds: undefined, posters: p.images };

  const chosen = sizeLabel(p.sizeGroups, sizes);
  const per = installmentValue(p);
  const href = `/producto/${p.slug}`;
  // textos editables desde el panel → Destacados (vacío = lo del producto)
  const c = home.content.drop;

  return (
    <section ref={sectionRef} id="drop" aria-labelledby="drop-title" className="relative overflow-hidden border-t border-silver-900 bg-void py-20 md:py-28">
      {/* fondo: grilla técnica + halo plateado que respira + haz de luz que cruza */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-grid bg-grid-cell opacity-70 [mask-image:radial-gradient(ellipse_at_70%_50%,black,transparent_70%)]" />
        {/* animaciones en CSS (se pausan solas fuera de pantalla) */}
        <div className="absolute right-[8%] top-1/2 h-[70vmin] w-[70vmin] animate-breathe rounded-full bg-[radial-gradient(circle,rgba(236,236,238,0.14),transparent_65%)] will-change-transform" />
        <div className="absolute -inset-y-1/4 w-1/3 animate-beam bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.05),transparent)] will-change-transform" />
      </div>

      <div className="relative mx-auto grid max-w-[1400px] items-center gap-10 px-4 md:grid-cols-[1fr_minmax(0,0.9fr)] md:gap-16 md:px-8">
        {/* ── copy + compra (izquierda en desktop) ── */}
        <div className="order-2 md:order-1">
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="flex items-center gap-3 font-grotesk text-micro uppercase text-silver-400">
            <span className="h-1.5 w-1.5 animate-flicker rounded-full bg-bone" />
            {c.kicker || dropKicker(media.kinds ?? media.sources.map(() => 'video' as const))}
          </motion.p>

          <h2 id="drop-title" className="mt-3">
            <span className="block overflow-hidden">
              <motion.span
                className="block font-sync text-[clamp(1.1rem,2.4vw,1.8rem)] font-bold uppercase text-silver-300"
                initial={{ y: '110%' }}
                animate={{ y: shown ? '0%' : '110%' }}
                transition={{ duration: 0.9, ease: EASE_BRUTAL }}
              >
                {c.eyebrow || HOME_DEFAULTS.drop.eyebrow}
              </motion.span>
            </span>
            <span className="block overflow-hidden">
              <motion.span
                className="text-chrome text-chrome--animated block font-brand uppercase text-giant"
                initial={{ y: '110%' }}
                animate={{ y: shown ? '0%' : '110%' }}
                transition={{ duration: 1, ease: EASE_BRUTAL, delay: 0.1 }}
              >
                {c.title || p.name}
              </motion.span>
            </span>
          </h2>

          <Badges product={p} max={4} className="mt-5" />
          <p className="mt-5 max-w-md font-grotesk text-sm leading-relaxed text-silver-300">{c.description || p.description}</p>

          {/* precios */}
          {p.fixedPrice ? <div className="mt-8 max-w-md"><FixedPrice product={p} size="detail" /></div> : (
          <div className="mt-8 flex flex-wrap items-end gap-6">
            <div>
              <p className="font-grotesk text-micro uppercase text-silver-500">Lista / tarjeta</p>
              <p className="font-grotesk text-lg tabular-nums md:text-2xl">{formatARS(p.price)}</p>
              {per && <p className="font-grotesk text-[11px] text-red-500">{p.installments} cuotas s/ interés de {formatARS(per)}</p>}
            </div>
            <div className="relative overflow-hidden rounded-sm bg-chrome-x bg-chrome-wide px-3 py-2 text-void md:px-4 md:py-3 shadow-chrome-inset animate-chrome-pan">
              <span aria-hidden className="pointer-events-none absolute inset-0 animate-sweep bg-sheen opacity-50" />
              <p className="relative font-grotesk text-[10px] font-bold uppercase tracking-[0.16em]">Transferencia / Mercado Pago · {discountLabel(discount)}</p>
              <p className="relative font-sync text-xl font-bold tabular-nums md:text-3xl">{formatARS(transferPrice(p, discount))}</p>
            </div>
          </div>
          )}

          {/* compra directa */}
          {!p.soldOut && (
            <div className="mt-8 max-w-md">
              <SizePicker groups={p.sizeGroups} value={sizes} onChange={setSizes} size="lg" />
              {tried && !chosen && <p className="mt-2 font-grotesk text-xs uppercase tracking-[0.12em] text-bone">↑ Elegí tu talle</p>}
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={() => {
                    setTried(true);
                    if (chosen) add(p, chosen);
                  }}
                  className="group relative overflow-hidden rounded-pill bg-bone px-8 py-4 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
                >
                  <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-sheen group-hover:animate-sweep" />
                  <span className="relative">{chosen ? `Agregar · talle ${chosen}` : 'Agregar al carrito'}</span>
                </button>
                <Link href={href} className="rounded-pill border border-silver-600 px-6 py-4 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone">
                  Ver ficha
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* ── video protagonista (derecha en desktop) ── */}
        <motion.div
          initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
          animate={{ clipPath: shown ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)' }}
          transition={{ duration: 1.3, ease: EASE_BRUTAL }}
          className="order-1 md:order-2"
        >
          <div className="chrome-border relative mx-auto aspect-[3/4] w-full max-w-[560px] overflow-hidden rounded-media bg-graphite shadow-chrome-glow">
            <VideoCycler sources={media.sources} kinds={media.kinds} posters={media.posters} interactiveBars label={`${p.name} — video`} />
            <div className="scanlines pointer-events-none absolute inset-0" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-void/60 to-transparent" />
            {/* esquinas técnicas */}
            {['left-3 top-8 border-l border-t', 'right-3 top-8 border-r border-t', 'left-3 bottom-3 border-l border-b', 'right-3 bottom-3 border-r border-b'].map((c) => (
              <span key={c} aria-hidden className={`pointer-events-none absolute z-10 h-5 w-5 border-bone/70 ${c}`} />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
