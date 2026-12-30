'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Logo3D } from '@/components/brand/Logo3D';
import { useCart } from '@/lib/cart';
import { lockScroll, scrollToSection } from '@/lib/scroll';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { useStore } from '@/lib/store-context';
import { InstagramIcon } from '@/components/ui/InstagramIcon';
import { FaqPanel } from '@/components/home/Faq';
import { HowToBuy } from './HowToBuy';

const LINKS = [
  { label: 'Sector 2x1', target: 'sector-2x1' },
  { label: 'Drop', target: 'drop' },
  { label: 'Prenda destacada', target: 'conjunto' },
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

  // En el inicio el menú queda transparente mientras se ve el hero y se vuelve negro recién cuando el hero
  // termina de pasar por debajo de la barra. En las demás páginas, apenas se scrollea un poco.
  // El hero se vigila con IntersectionObserver (no se mide nada en cada evento de scroll: en iPhone eso traba).
  const [hasHero, setHasHero] = useState(false);
  useEffect(() => {
    const hero = pathname === '/' ? document.getElementById('inicio') : null;
    setHasHero(!!hero);
    if (!hero) {
      setSolid(window.scrollY > 24);
      return;
    }
    // la "línea" de corte es el borde de abajo del header (anuncios + menú, alto fijo)
    const headerH = Math.round(document.querySelector('header')?.getBoundingClientRect().height ?? 0);
    const io = new IntersectionObserver(([e]) => setSolid(!e.isIntersecting), { rootMargin: `-${headerH + 1}px 0px 0px 0px` });
    io.observe(hero);
    return () => io.disconnect();
  }, [pathname]);
  useMotionValueEvent(scrollY, 'change', (y) => {
    if (!hasHero) setSolid(y > 24);
  });

  const [menu, setMenu] = useState(false);
  const [faq, setFaq] = useState(false);
  const { settings, promos, home } = useStore();
  const instagramUrl = settings.instagramUrl;
  // solo los links de las secciones que se ven en la tienda
  const links = LINKS.filter((l) =>
    l.target === 'sector-2x1' ? home.promos && promos.some((p) => p.visible)
    : l.target === 'drop' ? home.videoDrop && !!home.videoDropId
    : l.target === 'conjunto' ? home.featuredSet && !!home.featuredSetId
    : l.target === 'catalogo' ? home.catalog
    : l.target === 'lookbook' ? home.lookbook
    : true,
  );

  const go = (target: string) => {
    setMenu(false);
    if (pathname === '/') scrollToSection(target);
    else router.push(`/#${target}`);
  };

  // menú del celular: bloquea el scroll de atrás y se cierra con Escape
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.documentElement.setAttribute('data-menu', '');
    lockScroll(true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      document.documentElement.removeAttribute('data-menu');
      lockScroll(false);
    };
  }, [menu]);
  useEffect(() => setMenu(false), [pathname]);

  return (
    <div
      className={`h-[var(--nav-h)] border-b transition-colors duration-500 ${
        solid || menu
          ? 'border-silver-800 bg-void/95'
          : pathname === '/'
            ? 'border-transparent bg-transparent' // inicio arriba de todo: el menú flota sobre la foto del hero
            : 'border-transparent bg-void'
      }`}
    >
      {/* grilla de 3 columnas: links | logo 3D centrado | instagram + carrito */}
      <nav className="mx-auto grid h-full max-w-[1920px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 md:px-8">
        <ul className="hidden items-center gap-1 justify-self-start lg:flex">
          {links.map((l) => (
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
        {/* celular: botón de menú (hamburguesa → X) */}
        <button
          onClick={() => setMenu((v) => !v)}
          aria-label={menu ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menu}
          className="relative grid h-10 w-10 place-items-center justify-self-start rounded-full border border-silver-800 transition-colors hover:border-bone lg:hidden"
        >
          <span className="relative block h-3 w-4">
            <motion.span
              className="absolute left-0 top-0 h-px w-4 bg-bone"
              animate={menu ? { y: 6, rotate: 45 } : { y: 0, rotate: 0 }}
              transition={{ duration: 0.35, ease: EASE_SILK }}
            />
            <motion.span
              className="absolute left-0 top-1.5 h-px w-4 bg-bone"
              animate={{ opacity: menu ? 0 : 1, scaleX: menu ? 0 : 1 }}
              transition={{ duration: 0.2 }}
            />
            <motion.span
              className="absolute left-0 top-3 h-px w-4 bg-bone"
              animate={menu ? { y: -6, rotate: -45 } : { y: 0, rotate: 0 }}
              transition={{ duration: 0.35, ease: EASE_SILK }}
            />
          </span>
        </button>

        {/* data-logo-slot: a donde vuela el logo de la intro; mientras dura (html[data-intro]) queda vacío */}
        <Link href="/" data-logo-slot className="justify-self-center [html[data-intro]_&]:opacity-0" aria-label="Narel — inicio">
          {/* ~36 px de alto en el celular, ~47 px en la compu.
              El chico lleva la perspectiva a escala del grande para que la intro aterrice igual en los dos */}
          <Logo3D size={40} perspective={(600 * 40) / 52} className="md:hidden" />
          <Logo3D size={52} className="hidden md:inline-block" />
        </Link>

        <div className="flex items-center gap-2 justify-self-end">
        <button
          type="button"
          onClick={() => {
            setMenu(false);
            setFaq(true);
          }}
          aria-label="Preguntas frecuentes"
          // en el celular está dentro del menú hamburguesa: la barra queda menú · logo · carrito
          className="hidden h-10 min-w-10 place-items-center rounded-pill md:grid border border-silver-800 px-0 font-grotesk text-label uppercase text-silver-200 transition-colors hover:border-bone hover:text-bone md:px-4"
        >
          <span className="hidden md:inline">Preguntas frecuentes</span>
          <span className="font-brand text-base md:hidden" aria-hidden>?</span>
        </button>
        <a
          href={instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram de Narel"
          className="hidden h-10 w-10 place-items-center rounded-full border border-silver-800 text-silver-200 transition-colors hover:border-bone hover:text-bone md:grid"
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

      {/* menú a pantalla completa (celular) */}
      <AnimatePresence>
        {menu && (
          <motion.div
            key="menu"
            className="fixed inset-x-0 bottom-0 top-[var(--header-h)] z-[85] flex flex-col bg-void px-6 pb-10 pt-8 lg:hidden"
            initial={{ clipPath: 'inset(0% 0% 100% 0%)' }}
            animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
            exit={{ clipPath: 'inset(0% 0% 100% 0%)' }}
            transition={{ duration: 0.6, ease: EASE_BRUTAL }}
          >
            {/* scrollea si no entra (celulares chicos): secciones + guía de compra */}
            <nav aria-label="Secciones" data-lenis-prevent className="-mx-6 flex-1 overflow-y-auto px-6 pb-6">
              <ul className="space-y-1">
                {links.map((l, i) => (
                  <li key={l.target} className="overflow-hidden">
                    <motion.button
                      onClick={() => go(l.target)}
                      initial={{ y: '110%' }}
                      animate={{ y: '0%' }}
                      exit={{ y: '110%' }}
                      transition={{ duration: 0.6, ease: EASE_SILK, delay: 0.12 + i * 0.06 }}
                      className="group flex w-full items-baseline gap-4 py-2 text-left"
                    >
                      <span className="font-mono text-[11px] text-silver-600">{String(i + 1).padStart(2, '0')}</span>
                      <span className="text-chrome font-brand uppercase text-4xl transition-transform duration-500 ease-silk group-active:translate-x-2">{l.label}</span>
                    </motion.button>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <HowToBuy delay={0.12 + links.length * 0.06} />
              </div>
            </nav>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, delay: 0.45 }}
              className="flex items-center gap-3 border-t border-silver-900 pt-6"
            >
              <button
                onClick={() => {
                  setMenu(false);
                  setFaq(true);
                }}
                className="rounded-pill border border-silver-700 px-4 py-3.5 font-grotesk text-label uppercase text-bone"
              >
                FAQ
              </button>
              <button
                onClick={() => {
                  setMenu(false);
                  setOpen(true);
                }}
                className="flex-1 rounded-pill bg-bone py-3.5 font-grotesk text-label font-bold uppercase text-void"
              >
                Ver carrito ({count})
              </button>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram de Narel"
                className="grid h-12 w-12 place-items-center rounded-full border border-silver-700 text-bone"
              >
                <InstagramIcon className="h-5 w-5" />
              </a>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <FaqPanel open={faq} onClose={() => setFaq(false)} />
    </div>
  );
}
