'use client';

import Image from '@/components/ui/SmartImage';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { StudioPhoto } from '@/lib/studio';

/**
 * Lookbook (fotos, nombres y orden desde el panel → Lookbook).
 * - Desktop: scroll horizontal ligado al scroll vertical (sección fijada).
 * - Celular: carrusel nativo que se desliza con el dedo (scroll-snap), sin fijar la página.
 */
export function Lookbook({ photos }: { photos: StudioPhoto[] }) {
  return (
    <section id="lookbook" aria-label="Lookbook" className="relative bg-void">
      <LookbookMobile photos={photos} />
      <LookbookDesktop photos={photos} />
    </section>
  );
}

function LookbookMobile({ photos }: { photos: StudioPhoto[] }) {
  return (
    <div className="py-16 md:hidden">
      <div className="mb-6 flex items-end justify-between px-4">
        <h2 className="font-brand uppercase text-5xl text-silver-300">Lookbook</h2>
        <span className="font-grotesk text-micro uppercase text-silver-500">Deslizá →</span>
      </div>
      <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {photos.map((s, i) => (
          <li key={s.id} className="relative aspect-[3/4] w-[72vw] shrink-0 snap-center overflow-hidden rounded-media chrome-border">
            <Image src={s.url} alt={s.alt || 'Lookbook Narel'} fill sizes="72vw" className="object-cover" />
            {s.alt && <span className="absolute bottom-3 left-3 rounded-pill bg-void/80 px-3 py-1 font-grotesk text-micro uppercase">{s.alt}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function LookbookDesktop({ photos }: { photos: StudioPhoto[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // cuánto hay que correr la fila para que la última foto llegue al borde (depende de cuántas fotos haya)
  const [dist, setDist] = useState(0);
  useEffect(() => {
    const ul = listRef.current;
    if (!ul) return;
    const measure = () => setDist(Math.max(0, ul.scrollWidth - ul.clientWidth + 32));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [photos.length]);
  const x = useTransform(scrollYProgress, [0, 1], [0, -dist]);

  return (
    <div ref={ref} className="relative hidden h-[260vh] md:block">
      <div className="sticky top-[var(--header-h)] flex h-[calc(100vh-var(--header-h))] flex-col justify-center overflow-hidden">
        <h2 className="mb-8 px-8 font-brand uppercase text-7xl text-silver-300">Lookbook</h2>
        <motion.ul ref={listRef} style={{ x }} className="flex gap-6 pl-8">
          {photos.map((s, i) => (
            <li
              key={s.id}
              className={`group relative aspect-[3/4] h-[54vh] shrink-0 overflow-hidden rounded-media chrome-border ${i % 2 ? 'translate-y-10' : ''}`}
            >
              <Image
                src={s.url}
                alt={s.alt || 'Lookbook Narel'}
                fill
                sizes="40vh"
                className="object-cover transition-transform duration-700 ease-silk group-hover:scale-105"
              />
              {s.alt && <span className="absolute bottom-3 left-3 rounded-pill bg-void/80 px-3 py-1 font-grotesk text-micro uppercase">{s.alt}</span>}
            </li>
          ))}
        </motion.ul>
      </div>
    </div>
  );
}
