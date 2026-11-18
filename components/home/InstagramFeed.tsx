'use client';

import { motion } from 'framer-motion';
import { useStore } from '@/lib/store-context';
import { EASE_SILK } from '@/lib/motion';
import { Logo3D } from '@/components/brand/Logo3D';
import { InstagramIcon } from '@/components/ui/InstagramIcon';

/** Tarjeta compacta de Instagram al final de la home: sin feed, solo el acceso al perfil. */
export function InstagramFeed() {
  const { settings } = useStore();
  const INSTAGRAM_URL = settings.instagramUrl;
  const INSTAGRAM_HANDLE = settings.instagramHandle;
  return (
    <section id="instagram" aria-label="Instagram" className="border-t border-silver-900 bg-ink px-4 py-16 md:py-20">
      <motion.a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false }}
        transition={{ duration: 0.8, ease: EASE_SILK }}
        whileHover={{ y: -4 }}
        className="chrome-border group relative mx-auto flex max-w-xl items-center gap-5 overflow-hidden rounded-media bg-carbon p-5 md:p-6"
      >
        <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-sheen opacity-30 group-hover:animate-sweep" />
        <Logo3D size={64} speed={9} />
        <span className="relative flex-1">
          <span className="block font-grotesk text-micro uppercase text-silver-500">Seguinos en Instagram</span>
          <span className="text-chrome mt-1 block font-sync text-lg font-bold md:text-2xl">{INSTAGRAM_HANDLE}</span>
        </span>
        <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-chrome text-void shadow-chrome-inset transition-transform duration-500 ease-silk group-hover:rotate-12">
          <InstagramIcon className="h-6 w-6" />
        </span>
      </motion.a>
    </section>
  );
}
