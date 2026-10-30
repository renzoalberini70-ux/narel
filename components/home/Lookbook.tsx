'use client';

import Image from 'next/image';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';

const SHOTS = [
  { src: '/images/lookbook-thorn-duo.jpg', label: 'Thorn set' },
  { src: '/images/zip-plk-cross-3.jpg', label: 'Zip Cross' },
  { src: '/images/baggy-jaque-mate-duo.jpg', label: 'Jaque Mate' },
  { src: '/images/hoodie-thorn-blanco-2.jpg', label: 'Thorn blanco' },
  { src: '/images/zip-sx-crew.jpg', label: 'SX crew' },
  { src: '/images/baggy-savaige-back.jpg', label: 'Savaige' },
];

/**
 * Lookbook.
 * - Desktop: scroll horizontal ligado al scroll vertical (sección fijada).
 * - Celular: carrusel nativo que se desliza con el dedo (scroll-snap), sin fijar la página.
 */
export function Lookbook() {
  return (
    <section id="lookbook" aria-label="Lookbook" className="relative bg-void">
      <LookbookMobile />
      <LookbookDesktop />
    </section>
  );
}

function LookbookMobile() {
  return (
    <div className="py-16 md:hidden">
      <div className="mb-6 flex items-end justify-between px-4">
        <h2 className="font-gothic text-5xl text-silver-300">Lookbook</h2>
        <span className="font-grotesk text-micro uppercase text-silver-500">Deslizá →</span>
      </div>
      <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SHOTS.map((s, i) => (
          <li key={s.src} className="relative aspect-[3/4] w-[72vw] shrink-0 snap-center overflow-hidden rounded-media chrome-border">
            <Image src={s.src} alt={s.label} fill sizes="72vw" className="object-cover" />
            <span className="absolute bottom-3 left-3 rounded-pill bg-void/80 px-3 py-1 font-grotesk text-micro uppercase">
              {String(i + 1).padStart(2, '0')} — {s.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LookbookDesktop() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], ['0%', '-62%']);

  return (
    <div ref={ref} className="relative hidden h-[260vh] md:block">
      <div className="sticky top-[var(--header-h)] flex h-[calc(100vh-var(--header-h))] flex-col justify-center overflow-hidden">
        <h2 className="mb-8 px-8 font-gothic text-7xl text-silver-300">Lookbook</h2>
        <motion.ul style={{ x }} className="flex gap-6 pl-8">
          {SHOTS.map((s, i) => (
            <li
              key={s.src}
              className={`group relative aspect-[3/4] h-[54vh] shrink-0 overflow-hidden rounded-media chrome-border ${i % 2 ? 'translate-y-10' : ''}`}
            >
              <Image
                src={s.src}
                alt={s.label}
                fill
                sizes="40vh"
                className="object-cover grayscale transition-[filter,transform] duration-700 ease-silk group-hover:scale-105 group-hover:grayscale-0"
              />
              <span className="absolute bottom-3 left-3 rounded-pill bg-void/80 px-3 py-1 font-grotesk text-micro uppercase">
                {String(i + 1).padStart(2, '0')} — {s.label}
              </span>
            </li>
          ))}
        </motion.ul>
      </div>
    </div>
  );
}
