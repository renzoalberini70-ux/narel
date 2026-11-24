'use client';

import Image from '@/components/ui/SmartImage';
import { motion } from 'framer-motion';
import {
  BARBER_INSTAGRAM_HANDLE,
  BARBER_INSTAGRAM_URL,
  STORE_ADDRESS,
  STORE_MAPS_URL,
  TATTOO_INSTAGRAM_HANDLE,
  TATTOO_INSTAGRAM_URL,
  TATTOO_WHATSAPP,
  TATTOO_WHATSAPP_DISPLAY,
  BARBER_WHATSAPP,
  BARBER_WHATSAPP_DISPLAY,
  waLinkTo,
} from '@/lib/catalog';
import { MaskText } from '@/components/ui/Reveal';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { InstagramIcon } from '@/components/ui/InstagramIcon';
import { WhatsAppIcon } from '@/components/ui/WhatsAppFloat';

type Shot = { src: string; alt: string };

const TATTOO: Shot[] = [
  { src: '/studio/tattoo-san-miguel.jpg', alt: 'Tatuaje de San Miguel Arcángel en el brazo, diseño disponible' },
  { src: '/studio/tattoo-cuello-angel.jpg', alt: 'Tatuaje en el cuello: ángel rezando con lettering One Life One Chance' },
  { src: '/studio/tattoo-dragon.jpg', alt: 'Tatuaje de dragón en negro y rojo en el antebrazo' },
];

const BARBER: Shot[] = [
  { src: '/studio/barber-corte-1.jpg', alt: 'Corte con degradé bajo y diseño de líneas' },
  { src: '/studio/barber-corte-2.jpg', alt: 'Corte con textura de rulos arriba y degradé' },
  { src: '/studio/barber-corte-3.jpg', alt: 'Corte mod con nuca marcada' },
  { src: '/studio/barber-corte-4.jpg', alt: 'Corte con degradé y raya diseñada' },
];

const PIERCING: Shot[] = [
  { src: '/studio/piercing-septum-labios.jpg', alt: 'Piercings de septum y labios con spikes' },
  { src: '/studio/piercing-helix.jpg', alt: 'Hélix piercing con strass' },
  { src: '/studio/piercing-labret.jpg', alt: 'Labret para hélix o lóbulo, ópalo y strass' },
  { src: '/studio/piercing-ombligo-serpiente.jpg', alt: 'Piercing de ombligo con forma de serpiente y strass' },
];

/** Tatuajes · Piercings · Barbería — en el mismo local. */
export function Studio() {
  return (
    <div className="border-t border-silver-800 bg-void">
      <StudioBlock
        id="tatuajes"
        kicker="Estudio · Maldito Duende"
        title="Tatuajes"
        text="Realismo, black & grey, lettering y color. Diseños propios o a pedido: traenos tu idea y la armamos juntos. Sesiones con turno previo."
        shots={TATTOO}
        igUrl={TATTOO_INSTAGRAM_URL}
        igHandle={TATTOO_INSTAGRAM_HANDLE}
        wa="¡Hola! Quiero pedir un turno para tatuarme."
        cta="Pedir turno de tatuaje"
      />
      <StudioBlock
        id="piercings"
        kicker="Estudio · Maldito Duende"
        title="Piercings"
        text="Perforaciones con material esterilizado y joyería de acero quirúrgico y titanio: hélix, lóbulo, septum, labret, ombligo y más. Te asesoramos con el cuidado."
        shots={PIERCING}
        igUrl={TATTOO_INSTAGRAM_URL}
        igHandle={TATTOO_INSTAGRAM_HANDLE}
        wa="¡Hola! Quiero pedir un turno para hacerme un piercing."
        cta="Pedir turno de piercing"
        reverse
      />
      <Barber />
    </div>
  );
}

function StudioBlock({
  id,
  kicker,
  title,
  text,
  shots,
  igUrl,
  igHandle,
  wa,
  cta,
  reverse = false,
}: {
  id: string;
  kicker: string;
  title: string;
  text: string;
  shots: Shot[];
  igUrl: string;
  igHandle: string;
  wa: string;
  cta: string;
  reverse?: boolean;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-b border-silver-800 py-16 md:py-24">
      <div className={`mx-auto grid max-w-[1400px] items-center gap-10 px-4 md:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16`}>
        <div className={reverse ? 'lg:order-2' : ''}>
          <p className="font-sync text-[clamp(1.1rem,2.4vw,1.8rem)] font-bold uppercase leading-tight text-silver-300">{kicker}</p>
          <h2 id={`${id}-title`} className="mt-3 overflow-hidden">
            <MaskText className="text-chrome block font-brand text-giant uppercase" duration={1}>
              {title}
            </MaskText>
          </h2>
          <p className="mt-5 max-w-md font-grotesk text-sm leading-relaxed text-silver-300">{text}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href={waLinkTo(TATTOO_WHATSAPP, wa)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-pill bg-bone px-6 py-3.5 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
            >
              <WhatsAppIcon className="h-5 w-5" />
              {cta}
            </a>
            <span className="basis-full font-grotesk text-xs text-silver-500">Turnos: WhatsApp {TATTOO_WHATSAPP_DISPLAY}</span>
            <a
              href={igUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-pill border border-silver-600 px-5 py-3.5 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone"
            >
              <InstagramIcon className="h-4 w-4" />
              {igHandle}
            </a>
          </div>
        </div>

        {/* galería: grilla en desktop, carrusel deslizable en celular */}
        <ul
          className={`flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] md:grid md:overflow-visible md:pb-0 [&::-webkit-scrollbar]:hidden ${
            shots.length === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'
          } ${reverse ? 'lg:order-1' : ''}`}
        >
          {shots.map((s, i) => (
            <motion.li
              key={s.src}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, margin: '-10% 0px' }}
              transition={{ duration: 0.7, ease: EASE_SILK, delay: i * 0.08 }}
              className="w-[62vw] shrink-0 snap-center md:w-auto"
            >
              <a href={igUrl} target="_blank" rel="noopener noreferrer" className="chrome-border group relative block aspect-[3/4] overflow-hidden rounded-media bg-carbon">
                <Image src={s.src} alt={s.alt} fill sizes="(min-width: 768px) 22vw, 62vw" className="object-cover transition-transform duration-700 ease-silk group-hover:scale-105" />
              </a>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Barber() {
  return (
    <section id="barberia" aria-labelledby="barberia-title" className="py-16 md:py-24">
      <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-4 md:grid-cols-2 md:gap-16 md:px-8">
        <motion.a
          href={BARBER_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          initial={{ opacity: 0, scale: 0.94 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false }}
          transition={{ duration: 0.9, ease: EASE_SILK }}
          className="chrome-border relative mx-auto block aspect-square w-full max-w-[260px] overflow-hidden rounded-full md:max-w-[300px] bg-black"
          aria-label={`Instagram ${BARBER_INSTAGRAM_HANDLE}`}
        >
          <Image src="/studio/barber-logo.jpg" alt="Narel Barber — barbería y peluquería" fill sizes="300px" className="object-cover" />
        </motion.a>

        <div>
          <p className="font-sync text-[clamp(1.1rem,2.4vw,1.8rem)] font-bold uppercase leading-tight text-silver-300">Barbería · Peluquería</p>
          <h2 id="barberia-title" className="mt-3 overflow-hidden">
            <MaskText className="text-chrome block font-brand text-giant uppercase" duration={1}>
              Narel Barber
            </MaskText>
          </h2>
          <p className="mt-5 max-w-md font-grotesk text-sm leading-relaxed text-silver-300">
            Cortes, fades, diseños y barba. Atendemos con turno en el mismo local:{' '}
            <a href={STORE_MAPS_URL} target="_blank" rel="noopener noreferrer" className="text-bone underline underline-offset-2">
              {STORE_ADDRESS}, Santa Fe
            </a>
            .
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href={waLinkTo(BARBER_WHATSAPP, '¡Hola! Quiero pedir un turno en la barbería.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-pill bg-bone px-6 py-3.5 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
            >
              <WhatsAppIcon className="h-5 w-5" />
              Pedir turno
            </a>
            <a
              href={BARBER_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-pill border border-silver-600 px-5 py-3.5 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone"
            >
              <InstagramIcon className="h-4 w-4" />
              {BARBER_INSTAGRAM_HANDLE}
            </a>
            <span className="basis-full font-grotesk text-xs text-silver-500">Turnos: WhatsApp {BARBER_WHATSAPP_DISPLAY}</span>
          </div>
        </div>
      </div>

      {/* trabajos */}
      <ul className="mx-auto mt-12 flex max-w-[1400px] snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] md:grid md:grid-cols-4 md:overflow-visible md:px-8 md:pb-0 [&::-webkit-scrollbar]:hidden">
        {BARBER.map((s, i) => (
          <motion.li
            key={s.src}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, margin: '-10% 0px' }}
            transition={{ duration: 0.7, ease: EASE_SILK, delay: i * 0.08 }}
            className="w-[62vw] shrink-0 snap-center md:w-auto"
          >
            <a href={BARBER_INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="chrome-border group relative block aspect-[4/5] overflow-hidden rounded-media bg-carbon">
              <Image src={s.src} alt={s.alt} fill sizes="(min-width: 768px) 25vw, 62vw" className="object-cover transition-transform duration-700 ease-silk group-hover:scale-105" />
            </a>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
