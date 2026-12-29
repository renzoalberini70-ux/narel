'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import Image from '@/components/ui/SmartImage';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { STORE_LOCATION as L, mapsDirectionsUrl, mapsEmbedUrl } from '@/lib/location';

/**
 * Ubicación del local: foto vertical de la fachada a la izquierda y mapa del mismo alto a la derecha;
 * debajo, dirección, horarios y "Cómo llegar".
 * El mapa es el embed común de Google Maps pasado a escala de grises e invertido,
 * para que quede en la paleta negro / plata de la tienda.
 */
export function Location() {
  const address = [L.street, L.city].filter(Boolean).join(', ');
  return (
    <section id="ubicacion" aria-label="Ubicación del local" className="border-t border-silver-900 bg-void px-4 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-[1400px]">
        {/* flex-wrap: en celulares de 360 px el título y la bajada no entran en una línea (ensanchaban la página) */}
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <h2 className="font-brand uppercase text-5xl text-silver-300 md:text-7xl">Ubicación</h2>
          <span className="pb-2 font-grotesk text-micro uppercase text-silver-500">Visitanos en el local</span>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: EASE_SILK }}
          className="mb-8 mt-4 max-w-3xl text-pretty font-grotesk text-base leading-relaxed text-silver-300 md:mb-12 md:mt-6 md:text-xl md:leading-relaxed"
        >
          <strong className="font-bold text-bone">De Santa Fe Capital al mundo.</strong> Menos humo y más calidad: te ofrecemos los mejores precios en todo lo que buscás. Pilcha, tattoos, piercings y
          barbería. No existe otro lugar igual.
        </motion.p>

        {/* ── foto + mapa (mismo alto en computadora) ── */}
        <div className="grid gap-6 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] md:gap-8">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-12% 0px' }}
            transition={{ duration: 0.9, ease: EASE_SILK }}
          >
            <StorePhoto />
          </motion.div>
          <MapPanel />
        </div>

        {/* ── datos ── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-8% 0px' }}
          transition={{ duration: 0.8, ease: EASE_SILK }}
          className="mt-8 grid gap-8 md:mt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] md:items-start md:gap-12"
        >
          <div>
            <p className="font-grotesk text-micro uppercase text-silver-500">Dirección</p>
            <p className="text-chrome mt-2 font-sync text-lg font-bold uppercase leading-tight md:text-xl">{address}</p>
            <p className="mt-1 font-grotesk text-sm text-silver-400">{L.province}, Argentina</p>
          </div>

          <div>
            <p className="font-grotesk text-micro uppercase text-silver-500">Horarios</p>
            <dl className="mt-2 divide-y divide-silver-900 border-y border-silver-900">
              {L.hours.map((h) => (
                <div key={h.days} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <dt className="font-grotesk text-[11px] uppercase tracking-[0.12em] text-silver-300">{h.days}</dt>
                  <dd className="font-grotesk text-sm tabular-nums text-silver-400">{h.time}</dd>
                </div>
              ))}
            </dl>
          </div>

          <a
            href={mapsDirectionsUrl(L.mapsQuery)}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative inline-flex w-fit items-center gap-3 overflow-hidden rounded-pill border border-silver-700 px-5 py-3 font-grotesk text-label uppercase text-bone transition-colors duration-500 ease-silk hover:border-bone md:mt-6"
          >
            <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-sheen opacity-25 group-hover:animate-sweep" />
            <PinIcon className="relative h-4 w-4" />
            <span className="relative">Cómo llegar</span>
            <span aria-hidden className="relative transition-transform duration-500 ease-silk group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
          </a>
        </motion.div>
      </div>
    </section>
  );
}

function StorePhoto() {
  return (
    <div className="chrome-border group relative aspect-[1600/1898] w-full overflow-hidden rounded-media bg-carbon">
      {L.photo ? (
        <Image
          src={L.photo}
          alt={`Fachada del local de Narel en ${L.street}, ${L.city}: Urban Clothing, Tattoo & Piercing y Barber`}
          fill
          sizes="(min-width: 768px) 38vw, 100vw"
          className="object-cover transition-transform duration-700 ease-silk group-hover:scale-[1.03]"
        />
      ) : (
        // placeholder hasta tener la foto real del local
        <div className="absolute inset-px grid place-items-center bg-grid bg-grid-cell">
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#000_85%)]" />
          <div className="relative text-center">
            <p className="text-chrome font-brand uppercase text-6xl md:text-7xl">Narel</p>
            <p className="mt-3 font-grotesk text-micro uppercase text-silver-500">El local · {L.city}</p>
          </div>
        </div>
      )}
      <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-sheen opacity-20 group-hover:animate-sweep" />
      {/* filo cromado por encima de la foto (el de .chrome-border queda debajo de la imagen) */}
      <span aria-hidden className="chrome-border pointer-events-none absolute inset-0 rounded-[inherit]" />
    </div>
  );
}

function MapPanel() {
  const reduce = useReducedMotion();
  const [loaded, setLoaded] = useState(false);
  const [touched, setTouched] = useState(false);
  // el iframe se monta recién en el navegador: si viniera en el HTML del servidor podría terminar de
  // cargar antes de que React escuche onLoad, y el mapa quedaría invisible para siempre
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { clipPath: 'inset(0 100% 0 0)' }}
      whileInView={reduce ? { opacity: 1 } : { clipPath: 'inset(0 0% 0 0)' }}
      viewport={{ once: true, margin: '-12% 0px' }}
      transition={{ duration: 1.2, ease: EASE_BRUTAL, delay: 0.15 }}
      onPointerEnter={() => setTouched(true)}
      className="chrome-border group relative aspect-[4/5] w-full overflow-hidden rounded-media bg-carbon sm:aspect-[4/3] md:aspect-auto md:h-full md:min-h-[480px]"
    >
      {/* mapa desaturado: gris + invertido = mapa oscuro; al pasar el mouse recupera un poco de detalle */}
      {mounted && <iframe
        title={`Mapa: Narel en ${L.city}`}
        src={mapsEmbedUrl(L.mapsQuery)}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        onLoad={() => setLoaded(true)}
        className={`absolute inset-px h-[calc(100%-2px)] w-[calc(100%-2px)] border-0 transition-[filter,opacity] duration-1000 ease-silk [filter:grayscale(1)_invert(0.92)_contrast(1.05)_brightness(0.9)] group-hover:[filter:grayscale(1)_invert(0.9)_contrast(1.15)_brightness(1)] ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />}

      {/* cargando: grilla + línea de escaneo */}
      {!loaded && (
        <div aria-hidden className="absolute inset-0 overflow-hidden bg-grid bg-grid-cell">
          <span className="absolute inset-x-0 top-0 h-1/3 animate-scan bg-gradient-to-b from-transparent via-silver-100/10 to-transparent" />
        </div>
      )}

      {/* bordes que funden el mapa con el negro de la página */}
      <span aria-hidden className="pointer-events-none absolute inset-px shadow-[inset_0_0_80px_20px_#000]" />

      {/* pin cromado que late sobre el local; se va cuando el usuario empieza a usar el mapa */}
      <motion.span
        aria-hidden
        initial={{ opacity: 0, scale: 0.6 }}
        animate={loaded && !touched ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
        transition={{ duration: 0.6, ease: EASE_SILK, delay: loaded && !touched ? 0.9 : 0 }}
        className="pointer-events-none absolute left-1/2 top-1/2 -ml-3 -mt-3 h-6 w-6"
      >
        <span className="absolute inset-0 rounded-full border border-silver-100 animate-pulse-ring" />
        <span className="absolute inset-0 rounded-full border border-silver-100 animate-pulse-ring [animation-delay:0.8s]" />
        <span className="absolute inset-[7px] rounded-full bg-chrome shadow-chrome-glow" />
      </motion.span>

      {/* etiqueta */}
      <span className="pointer-events-none absolute bottom-3 left-3 rounded-pill bg-void/80 px-3 py-1 font-grotesk text-micro uppercase text-silver-200 backdrop-blur-sm">
        {L.city} — AR
      </span>
    </motion.div>
  );
}

function PinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden>
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}
