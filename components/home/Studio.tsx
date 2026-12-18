'use client';

import Link from 'next/link';
import Image from '@/components/ui/SmartImage';
import { motion } from 'framer-motion';
import { STORE_ADDRESS, STORE_MAPS_URL, waLinkTo } from '@/lib/catalog';
import { STUDIO_INFO, type StudioPhoto, type StudioPhotos, type StudioSection } from '@/lib/studio';
import { MaskText } from '@/components/ui/Reveal';
import { EASE_SILK } from '@/lib/motion';
import { InstagramIcon } from '@/components/ui/InstagramIcon';
import { WhatsAppIcon } from '@/components/ui/WhatsAppFloat';

/** Fotos del book que se ven en el inicio (el resto, en la página del book). */
const PREVIEW = 4;

/** Tatuajes y piercings (mismo artista) · Barbería — en el mismo local. */
export function Studio({ photos }: { photos: StudioPhotos }) {
  return (
    <div className="border-t border-silver-800 bg-void">
      <section id="estudio" aria-labelledby="estudio-title" className="border-b border-silver-800 py-16 md:py-24">
        <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-4 md:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div>
            <Heading section="estudio" />
            <p className="mt-5 max-w-md font-grotesk text-sm leading-relaxed text-silver-300">{STUDIO_INFO.estudio.text}</p>
            <PriceNote section="estudio" />
            <Actions section="estudio" count={photos.estudio.length} />
          </div>
          <Preview section="estudio" photos={photos.estudio} />
        </div>
      </section>

      <section id="barberia" aria-labelledby="barberia-title" className="py-16 md:py-24">
        <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-4 md:grid-cols-2 md:gap-16 md:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: false }}
            transition={{ duration: 0.9, ease: EASE_SILK }}
          >
            <Link
              href={STUDIO_INFO.barberia.href}
              className="chrome-border relative mx-auto block aspect-square w-full max-w-[260px] overflow-hidden rounded-full bg-black md:max-w-[300px]"
              aria-label="Ver el book de la barbería"
            >
              <Image src="/studio/barber-logo.jpg" alt="Narel Barber — barbería y peluquería" fill sizes="300px" className="object-cover" />
            </Link>
          </motion.div>

          <div>
            <Heading section="barberia" />
            <p className="mt-5 max-w-md font-grotesk text-sm leading-relaxed text-silver-300">
              {STUDIO_INFO.barberia.text}{' '}
              <a href={STORE_MAPS_URL} target="_blank" rel="noopener noreferrer" className="text-bone underline underline-offset-2">
                {STORE_ADDRESS}, Santa Fe
              </a>
              .
            </p>
            <PriceNote section="barberia" />
            <Actions section="barberia" count={photos.barberia.length} />
          </div>
        </div>
        <div className="mx-auto mt-12 max-w-[1400px] px-4 md:px-8">
          <Preview section="barberia" photos={photos.barberia} aspect="aspect-[4/5]" swipeHint />
        </div>
      </section>
    </div>
  );
}

function Heading({ section }: { section: StudioSection }) {
  const info = STUDIO_INFO[section];
  return (
    <>
      <p className="font-sync text-[clamp(1.1rem,2.4vw,1.8rem)] font-bold uppercase leading-tight text-silver-300">{info.kicker}</p>
      <h2 id={`${section}-title`} className="mt-3 overflow-hidden">
        <MaskText className="text-chrome block font-brand text-giant uppercase" duration={1}>
          {info.title}
        </MaskText>
      </h2>
    </>
  );
}

/** Precio destacado de la sección (si tiene). */
export function PriceNote({ section }: { section: StudioSection }) {
  const price = STUDIO_INFO[section].price;
  if (!price) return null;
  return (
    <div className="mt-5 max-w-md rounded-media border border-silver-700 bg-carbon/60 px-4 py-3 font-grotesk">
      <p className="text-sm font-bold text-bone">{price.label}</p>
      {price.note && <p className="mt-1 text-xs leading-relaxed text-silver-400">{price.note}</p>}
    </div>
  );
}

/** Botón principal → book de fotos. Al lado: turno por WhatsApp e Instagram. */
export function Actions({ section, count, showBook = true }: { section: StudioSection; count?: number; showBook?: boolean }) {
  const info = STUDIO_INFO[section];
  return (
    <div className="mt-7 flex flex-col items-start gap-3">
      {showBook && (
        <Link
          href={info.href}
          className="group inline-flex items-center gap-3 rounded-pill bg-bone px-6 py-3.5 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
        >
          <GridIcon className="h-4 w-4" />
          Ver book de fotos
          {count ? <span className="rounded-pill bg-void/10 px-2 py-0.5 text-[10px]">{count}</span> : null}
          <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
        </Link>
      )}
      <div className="flex flex-wrap gap-3">
        <a
          href={waLinkTo(info.wa, info.waText)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2.5 rounded-pill border border-silver-600 px-5 py-3.5 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone"
        >
          <WhatsAppIcon className="h-4 w-4" />
          Pedir turno
        </a>
        <a
          href={info.igUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2.5 rounded-pill border border-silver-600 px-5 py-3.5 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone"
        >
          <InstagramIcon className="h-4 w-4" />
          {info.igHandle}
        </a>
      </div>
      <span className="font-grotesk text-xs text-silver-500">Turnos: WhatsApp {info.waDisplay}</span>
    </div>
  );
}

/** Primeras fotos del book: grilla en desktop, carrusel deslizable en celular. Cada una lleva al book. */
function Preview({ section, photos, aspect = 'aspect-[3/4]', swipeHint }: { section: StudioSection; photos: StudioPhoto[]; aspect?: string; swipeHint?: boolean }) {
  const shown = photos.slice(0, PREVIEW);
  if (shown.length === 0) return null;
  const cols = shown.length >= 4 ? 'md:grid-cols-4' : shown.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2';
  return (
    <>
    {/* en el celular las fotos son un carrusel: aviso para deslizar, como en el lookbook */}
    {swipeHint && shown.length > 1 && <p className="mb-3 text-right font-grotesk text-micro uppercase text-silver-500 md:hidden">Deslizá →</p>}
    <ul className={`flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] md:grid md:overflow-visible md:pb-0 [&::-webkit-scrollbar]:hidden ${cols}`}>
      {shown.map((s, i) => (
        <motion.li
          key={s.id}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, margin: '-10% 0px' }}
          transition={{ duration: 0.7, ease: EASE_SILK, delay: i * 0.08 }}
          className="w-[62vw] shrink-0 snap-center md:w-auto"
        >
          <Link
            href={`${STUDIO_INFO[section].href}#foto-${i + 1}`}
            className={`chrome-border group relative block ${aspect} overflow-hidden rounded-media bg-carbon`}
            aria-label={`Ver en el book: ${s.alt || `foto ${i + 1}`}`}
          >
            <Image src={s.url} alt={s.alt} fill sizes="(min-width: 768px) 22vw, 62vw" className="object-cover transition-transform duration-700 ease-silk group-hover:scale-105" />
          </Link>
        </motion.li>
      ))}
    </ul>
    </>
  );
}

export function GridIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}
