'use client';

import Image from '@/components/ui/SmartImage';
import Link from 'next/link';
import { FixedPrice } from '@/components/product/FixedPrice';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import { formatARS, transferPrice, type Product } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { Badges } from '@/components/product/Badges';
import { HOME_DEFAULTS } from '@/lib/store-types';

/** CONJUNTO DESTACADO — foto editorial a sangre + desglose de prendas + precio del set. */
export function FeaturedSet() {
  const { getById, home, settings } = useStore();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-8%', '8%']);
  const set = getById(home.featuredSetId);
  if (!set) return null;
  const parts = (set.includes ?? []).map((id) => getById(id)).filter(Boolean) as Product[];
  const href = `/producto/${set.slug}`;
  // textos y foto editables desde el panel → Destacados (vacío = lo del producto)
  const c = home.content.set;
  const image = c.image || set.images[0];

  return (
    <section id="conjunto" ref={ref} aria-labelledby="conjunto-title" className="relative overflow-hidden border-t border-silver-900 bg-void py-20 md:py-28">
      <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-4 md:grid-cols-2 md:gap-16 md:px-8">
        {/* foto */}
        <motion.div
          initial={{ clipPath: 'inset(0% 100% 0% 0%)' }}
          whileInView={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          viewport={{ once: true, margin: '-15% 0px' }}
          transition={{ duration: 1.3, ease: EASE_BRUTAL }}
          className="chrome-border relative aspect-[3/4] overflow-hidden rounded-media"
        >
          <Link href={href} className="group absolute inset-0" aria-label={`Ver ${set.name}`}>
            {/* parallax solo en la compu: en táctil (data-touch-static) la foto queda quieta */}
            <motion.div data-touch-static style={{ y }} className="absolute -inset-y-[10%] inset-x-0">
              <Image
                src={image}
                alt={`${set.name} — ${set.variant}`}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover transition-transform duration-[1.4s] ease-silk group-hover:scale-105"
              />
            </motion.div>
            <div className="scanlines absolute inset-0" />
          </Link>
          <Badges product={set} className="pointer-events-none absolute left-4 top-4" />
          <span className="pointer-events-none absolute bottom-4 right-4 font-brand uppercase text-6xl text-bone/80 md:text-7xl">✦</span>
        </motion.div>

        {/* copy */}
        <div>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="font-grotesk text-micro uppercase text-silver-500"
          >
            {c.kicker || HOME_DEFAULTS.set.kicker}
          </motion.p>
          {/* la animación la dispara el h2 (visible): el texto arranca escondido dentro de su caja
              y el navegador nunca lo detectaría como "en pantalla" */}
          <motion.h2 id="conjunto-title" className="mt-3 overflow-hidden" initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }}>
            <motion.span
              className="text-chrome text-chrome--animated block font-brand uppercase text-giant"
              variants={{ hidden: { y: '110%' }, show: { y: '0%' } }}
              transition={{ duration: 1, ease: EASE_BRUTAL }}
            >
              {c.title || set.name.replace(/^conjunto\s+/i, '')}
            </motion.span>
          </motion.h2>
          <p className="mt-5 max-w-md font-grotesk text-sm leading-relaxed text-silver-300">{c.description || set.description}</p>

          <ul className="mt-8 divide-y divide-silver-800 border-y border-silver-800">
            {parts.map((p, i) => (
              <motion.li
                key={p.id}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 + i * 0.1, ease: EASE_SILK, duration: 0.7 }}
              >
                <Link href={`/producto/${p.slug}`} className="group flex items-center gap-4 py-4">
                  <span className="relative aspect-[4/5] w-14 overflow-hidden rounded-media">
                    <Image src={p.images[0]} alt="" fill sizes="56px" className="object-cover" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-grotesk text-sm uppercase tracking-[0.06em] group-hover:text-silver-100">{p.name}</span>
                    <span className="block font-grotesk text-micro uppercase text-silver-500">{p.variant}</span>
                  </span>
                  <s className="font-grotesk text-sm tabular-nums text-silver-600">{formatARS(p.price)}</s>
                </Link>
              </motion.li>
            ))}
          </ul>

          {set.fixedPrice ? <div className="mt-8 max-w-md"><FixedPrice product={set} size="detail" /></div> : (
          <div className="mt-8 flex flex-wrap items-end gap-6">
            <div>
              <p className="font-grotesk text-micro uppercase text-silver-500">Conjunto · lista</p>
              <p className="font-grotesk text-lg tabular-nums md:text-2xl">{formatARS(set.price)}</p>
            </div>
            <div className="rounded-sm bg-chrome-x bg-chrome-wide px-3 py-2 text-void md:px-4 md:py-3 shadow-chrome-inset animate-chrome-pan">
              <p className="font-grotesk text-[10px] font-bold uppercase tracking-[0.16em]">Transferencia / Mercado Pago</p>
              <p className="font-sync text-xl font-bold tabular-nums md:text-3xl">{formatARS(transferPrice(set, settings.transferDiscount))}</p>
            </div>
          </div>
          )}

          <Link
            href={href}
            className="group mt-8 inline-flex items-center gap-4 rounded-pill bg-bone px-8 py-4 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
          >
            {c.cta || HOME_DEFAULTS.set.cta}
            <span className="transition-transform duration-500 ease-silk group-hover:translate-x-1">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
