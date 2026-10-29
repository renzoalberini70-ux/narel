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

/** Scroll horizontal ligado al scroll vertical (sticky). */
export function Lookbook() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], ['0%', '-62%']);

  return (
    <section id="lookbook" ref={ref} aria-label="Lookbook" className="relative h-[260vh] bg-void">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <h2 className="mb-8 px-4 font-gothic text-5xl text-silver-300 md:px-8 md:text-7xl">Lookbook</h2>
        <motion.ul style={{ x }} className="flex gap-4 pl-4 md:gap-6 md:pl-8">
          {SHOTS.map((s, i) => (
            <li
              key={s.src}
              className={`group relative aspect-[3/4] h-[58vh] shrink-0 overflow-hidden rounded-media chrome-border ${
                i % 2 ? 'translate-y-10' : ''
              }`}
            >
              <Image
                src={s.src}
                alt={s.label}
                fill
                sizes="45vh"
                className="object-cover grayscale transition-[filter,transform] duration-700 ease-silk group-hover:scale-105 group-hover:grayscale-0"
              />
              <span className="absolute bottom-3 left-3 rounded-pill bg-void/80 px-3 py-1 font-grotesk text-micro uppercase">
                {String(i + 1).padStart(2, '0')} — {s.label}
              </span>
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}
