'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useState } from 'react';
import { Logo3D } from '@/components/brand/Logo3D';
import { useCart } from '@/lib/cart';
import { scrollToSection } from '@/lib/scroll';

const LINKS = [
  { label: 'Sector 2x1', target: 'sector-2x1' },
  { label: 'Conjunto', target: 'conjunto' },
  { label: 'Catálogo', target: 'catalogo' },
  { label: 'Lookbook', target: 'lookbook' },
];

/** Navbar SIEMPRE visible (va dentro del header sticky). Al scrollear solo se vuelve sólida. */
export function Navbar() {
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  const { count, setOpen } = useCart();
  const pathname = usePathname();
  const router = useRouter();

  useMotionValueEvent(scrollY, 'change', (y) => setSolid(y > 24));

  const go = (target: string) => {
    if (pathname === '/') scrollToSection(target);
    else router.push(`/#${target}`);
  };

  return (
    <div className={`h-[var(--nav-h)] border-b transition-colors duration-500 ${solid ? 'border-silver-800 bg-void/95' : 'border-transparent bg-void'}`}>
      <nav className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-4 px-4 md:px-8">
        <Link href="/" className="group flex items-center gap-3" aria-label="Narel — inicio">
          <Logo3D size={46} />
          <span className="text-chrome font-gothic text-3xl leading-none">Narel</span>
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.target}>
              <button
                onClick={() => go(l.target)}
                className="group relative rounded-pill px-4 py-2 font-grotesk text-label uppercase text-silver-200 transition-colors hover:text-bone"
              >
                {l.label}
                <span className="absolute inset-x-4 -bottom-px h-px origin-left scale-x-0 bg-chrome-x transition-transform duration-500 ease-brutal group-hover:scale-x-100" />
              </button>
            </li>
          ))}
        </ul>

        <button
          onClick={() => setOpen(true)}
          className="chrome-border relative flex items-center gap-2 rounded-pill px-4 py-2 font-grotesk text-label uppercase"
          aria-label={`Abrir carrito (${count})`}
        >
          Carrito
          <motion.span
            key={count}
            initial={{ scale: 1.6 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 15 }}
            className="grid h-5 min-w-5 place-items-center rounded-pill bg-chrome px-1.5 font-sync text-[10px] font-bold text-void"
          >
            {count}
          </motion.span>
        </button>
      </nav>
    </div>
  );
}
