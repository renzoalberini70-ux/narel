'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Image from '@/components/ui/SmartImage';
import { Actions, PriceNote } from '@/components/home/Studio';
import { STUDIO_INFO, type StudioPhoto, type StudioSection } from '@/lib/studio';
import { EASE_SILK } from '@/lib/motion';
import { lockScroll } from '@/lib/scroll';

/** Página del book: todas las fotos del sector, con visor a pantalla completa. */
export function StudioBook({ section, photos }: { section: StudioSection; photos: StudioPhoto[] }) {
  const info = STUDIO_INFO[section];
  const other: StudioSection = section === 'estudio' ? 'barberia' : 'estudio';
  const [open, setOpen] = useState<number | null>(null);

  // si se llega desde una foto del inicio (#foto-3), se abre esa
  useEffect(() => {
    const m = /^#foto-(\d+)$/.exec(window.location.hash);
    const i = m ? Number(m[1]) - 1 : -1;
    if (i >= 0 && i < photos.length) setOpen(i);
  }, [photos.length]);

  const close = useCallback(() => {
    setOpen(null);
    if (window.location.hash) history.replaceState(null, '', window.location.pathname);
  }, []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length)), [photos.length]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    document.body.style.overflow = 'hidden';
    lockScroll(true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      lockScroll(false);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close, step]);

  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-20 pt-10 md:px-8 md:pb-28 md:pt-16">
      <Link href={`/#${section}`} className="font-grotesk text-label uppercase text-silver-400 transition-colors hover:text-bone">
        ← Volver a la tienda
      </Link>

      <div className="mt-8 grid gap-8 border-b border-silver-800 pb-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="font-sync text-[clamp(1rem,2vw,1.5rem)] font-bold uppercase leading-tight text-silver-300">{info.kicker} · Book</p>
          <h1 className="text-chrome mt-3 font-brand text-giant uppercase">{info.title}</h1>
          <p className="mt-5 max-w-xl font-grotesk text-sm leading-relaxed text-silver-300">{info.text}</p>
          <PriceNote section={section} />
        </div>
        <Actions section={section} showBook={false} />
      </div>

      {photos.length === 0 ? (
        <p className="py-24 text-center font-grotesk text-sm text-silver-500">Pronto vas a ver los trabajos acá. Mientras, mirá el Instagram.</p>
      ) : (
        <ul className="mt-10 columns-2 gap-3 md:columns-3 md:gap-4 xl:columns-4">
          {photos.map((p, i) => (
            <motion.li
              key={p.id}
              id={`foto-${i + 1}`}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-5% 0px' }}
              transition={{ duration: 0.6, ease: EASE_SILK, delay: (i % 4) * 0.06 }}
              className="mb-3 break-inside-avoid md:mb-4"
            >
              <button
                type="button"
                onClick={() => setOpen(i)}
                className="chrome-border group relative block w-full overflow-hidden rounded-media bg-carbon"
                aria-label={`Ampliar ${p.alt || `foto ${i + 1}`}`}
              >
                <Image
                  src={p.url}
                  alt={p.alt}
                  width={800}
                  height={1000}
                  sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="h-auto w-full transition-transform duration-700 ease-silk group-hover:scale-105"
                />
              </button>
            </motion.li>
          ))}
        </ul>
      )}

      <div className="mt-16 flex justify-center">
        <Link
          href={STUDIO_INFO[other].href}
          className="inline-flex items-center gap-2.5 rounded-pill border border-silver-600 px-5 py-3.5 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone"
        >
          Ver también: {STUDIO_INFO[other].title} →
        </Link>
      </div>

      {/* visor */}
      <AnimatePresence>
        {open !== null && photos[open] && (
          <motion.div
            key="viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/95"
            role="dialog"
            aria-modal="true"
            aria-label={`Foto ${open + 1} de ${photos.length}`}
            onClick={close}
          >
            <div className="relative h-[82vh] w-[92vw] md:w-[80vw]" onClick={(e) => e.stopPropagation()}>
              <Image key={photos[open].id} src={photos[open].url} alt={photos[open].alt} fill sizes="92vw" className="object-contain" priority />
            </div>
            <p className="absolute bottom-5 left-1/2 -translate-x-1/2 font-mono text-xs text-silver-400">
              {open + 1} / {photos.length}
            </p>
            <button onClick={close} className="absolute right-4 top-4 rounded-pill border border-silver-600 px-4 py-2 font-grotesk text-label uppercase text-bone hover:border-bone">
              Cerrar ✕
            </button>
            {photos.length > 1 && (
              <>
                <ViewerArrow dir={-1} onClick={(e) => { e.stopPropagation(); step(-1); }} />
                <ViewerArrow dir={1} onClick={(e) => { e.stopPropagation(); step(1); }} />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function ViewerArrow({ dir, onClick }: { dir: -1 | 1; onClick: (e: React.MouseEvent) => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={dir < 0 ? 'Foto anterior' : 'Foto siguiente'}
      className={`absolute top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-silver-600 bg-black/60 font-grotesk text-lg text-bone hover:border-bone ${dir < 0 ? 'left-3 md:left-6' : 'right-3 md:right-6'}`}
    >
      {dir < 0 ? '←' : '→'}
    </button>
  );
}
