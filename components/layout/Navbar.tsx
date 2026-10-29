'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useState } from 'react';
import { scrollToSection } from '@/lib/scroll';

const LINKS = [
  { label: 'Sector 2x1', target: 'sector-2x1' },
  { label: 'Catálogo', target: 'catalogo' },
  { label: 'Lookbook', target: 'lookbook' },
];

export function Navbar() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);

  // se esconde al bajar, vuelve al subir
  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(y > prev && y > 240);
    setSolid(y > 24);
  });

  return (
    <motion.header
      animate={{ y: hidden ? '-110%' : '0%' }}
      transition={{ duration: 0.45, ease: [0.76, 0, 0.24, 1] }}
      className={`sticky top-0 z-40 h-[var(--nav-h)] border-b transition-colors duration-500 ${
        solid ? 'border-silver-800 bg-void' : 'border-transparent bg-void/0'
      }`}
    >
      <nav className="mx-auto flex h-full max-w-[1400px] items-center justify-between px-4 md:px-8">
        <Link href="/" className="group flex items-center gap-3" aria-label="Narel — inicio">
          <Image
            src="/brand/narel-mark.png"
            alt=""
            width={44}
            height={40}
            priority
            className="h-9 w-auto transition-transform duration-500 ease-silk group-hover:rotate-[-6deg] group-hover:scale-110"
          />
          <span className="text-chrome font-gothic text-3xl leading-none">Narel</span>
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.target}>
              <button
                onClick={() => scrollToSection(l.target)}
                className="group relative rounded-pill px-4 py-2 font-grotesk text-label uppercase text-silver-200 transition-colors hover:text-bone"
              >
                {l.label}
                <span className="absolute inset-x-4 -bottom-px h-px origin-left scale-x-0 bg-chrome-x transition-transform duration-500 ease-brutal group-hover:scale-x-100" />
              </button>
            </li>
          ))}
        </ul>

        <button
          className="chrome-border relative flex items-center gap-2 rounded-pill px-4 py-2 font-grotesk text-label uppercase"
          aria-label="Abrir carrito"
        >
          Carrito
          <span className="grid h-5 min-w-5 place-items-center rounded-pill bg-chrome px-1.5 font-sync text-[10px] font-bold text-void">
            0
          </span>
        </button>
      </nav>
    </motion.header>
  );
}
