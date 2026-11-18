'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useState } from 'react';
import { Logo3D } from '@/components/brand/Logo3D';
import { useCart } from '@/lib/cart';
import { scrollToSection } from '@/lib/scroll';
import { useStore } from '@/lib/store-context';
import { InstagramIcon } from '@/components/ui/InstagramIcon';

const LINKS = [
  { label: 'Sector 2x1', target: 'sector-2x1' },
  { label: 'Drop', target: 'drop' },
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
      {/* grilla de 3 columnas: links | logo 3D centrado | instagram + carrito */}
      <nav className="mx-auto grid h-full max-w-[1400px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 md:px-8">
        <ul className="hidden items-center gap-1 justify-self-start lg:flex">
          {LINKS.map((l) => (
            <li key={l.target}>
              <button
                onClick={() => go(l.target)}
                className="group relative rounded-pill px-3 py-2 font-grotesk text-label uppercase text-silver-200 transition-colors hover:text-bone xl:px-4"
              >
                {l.label}
                <span className="absolute inset-x-3 -bottom-px h-px origin-left scale-x-0 bg-chrome-x transition-transform duration-500 ease-brutal group-hover:scale-x-100 xl:inset-x-4" />
              </button>
            </li>
          ))}
        </ul>
        <span className="lg:hidden" />

        <Link href="/" className="justify-self-center" aria-label="Narel — inicio">
          <Logo3D size={54} />
        </Link>

        <div className="flex items-center gap-2 justify-self-end">
        <a
          href={useStore().settings.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram de Narel"
          className="grid h-10 w-10 place-items-center rounded-full border border-silver-800 text-silver-200 transition-colors hover:border-bone hover:text-bone"
        >
          <InstagramIcon />
        </a>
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
        </div>
      </nav>
    </div>
  );
}
