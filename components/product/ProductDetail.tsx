'use client';

import Image from '@/components/ui/SmartImage';
import Link from 'next/link';
import { FixedPrice } from '@/components/product/FixedPrice';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import {
  discountLabel,
  formatARS,
  installmentValue,
  MAX_QTY,
  maxQty,
  transferPrice,
  type Product,
} from '@/lib/catalog';
import { useCart } from '@/lib/cart';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { scrollToY } from '@/lib/scroll';
import { modelColors } from '@/lib/models';
import { Badges } from './Badges';
import { ColorPicker } from './ColorPicker';
import { PaymentMethods, ShippingInfo } from './PaymentMethods';
import { ShippingCalculator } from './ShippingCalculator';
import { SizePicker, sizeLabel } from './SizePicker';
import { parseMeasures, SizeGuide } from './SizeGuide';
import { TrustBadges } from './TrustBadges';
import { WhatsAppIcon } from '@/components/ui/WhatsAppFloat';
import { VideoCycler } from '@/components/ui/VideoCycler';

/** Ficha de producto: galería con miniaturas + columna de compra fija (sticky). */
export function ProductDetail({ product: initial }: { product: Product }) {
  const { products } = useStore();
  const colors = modelColors(initial, products);
  const [colorId, setColorId] = useState(initial.id);
  const product = colors.find((c) => c.id === colorId) ?? initial;
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);
  const { add, lines } = useCart();
  const { getById, settings, wa, categories } = useStore();
  const discount = settings.transferDiscount;

  // cambia de color sin salir de la ficha (el link queda con el color elegido, para compartirlo)
  const pickColor = (c: Product) => {
    if (c.id === product.id) return;
    setColorId(c.id);
    setActive(0);
    setZoom(null);
    setSizes({});
    setQty(1);
    setTried(false);
    setJustAdded(false);
    window.history.replaceState(null, '', `/producto/${c.slug}`);
  };

  const final = transferPrice(product, discount);
  const perInstallment = installmentValue(product);
  const chosen = sizeLabel(product.sizeGroups, sizes);
  // las medidas por talle van en un panel aparte; en la ficha queda solo el resto de los detalles
  const { measures, rest: details } = parseMeasures(product.details);
  const parts = product.includes?.map((id) => getById(id)).filter(Boolean) as Product[] | undefined;

  // unidades que todavía se pueden sumar en el talle elegido (stock menos lo que ya está en el carrito)
  const sizeMax = chosen ? maxQty(product, chosen) : MAX_QTY;
  const inCart = chosen ? lines.find((l) => l.productId === product.id && l.size === chosen)?.qty ?? 0 : 0;
  const avail = Math.max(0, sizeMax - inCart);
  const shownQty = Math.max(1, Math.min(qty, avail));
  const lowStock = !!chosen && sizeMax > 0 && sizeMax < MAX_QTY && sizeMax <= settings.lowStockThreshold;

  const [justAdded, setJustAdded] = useState(false);
  const sizeRef = useRef<HTMLDivElement>(null);
  const buyRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);

  const onAdd = () => {
    setTried(true);
    if (!chosen || avail <= 0) return;
    add(product, chosen, shownQty);
    setJustAdded(true);
  };
  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(false), 1600);
    return () => clearTimeout(t);
  }, [justAdded]);

  // celular: barra de compra fija mientras el botón principal no está en pantalla
  useEffect(() => {
    const el = buyRef.current;
    if (!el || product.soldOut) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting), { rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [product.soldOut]);
  useEffect(() => {
    const html = document.documentElement;
    if (showBar) html.setAttribute('data-buybar', '');
    else html.removeAttribute('data-buybar');
    return () => html.removeAttribute('data-buybar');
  }, [showBar]);

  const barAction = () => {
    if (chosen) return onAdd();
    setTried(true);
    const el = sizeRef.current;
    if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY - 140);
  };

  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-16 pt-6 md:px-8 md:pt-10">
      {/* migas */}
      <nav aria-label="Ruta" className="mb-6 font-grotesk text-micro uppercase text-silver-500">
        <Link href="/" className="hover:text-bone">Inicio</Link>
        <span className="mx-2">/</span>
        <Link href="/#catalogo" className="hover:text-bone">{categories.find((c) => c.id === product.category)?.label ?? product.category}</Link>
        <span className="mx-2">/</span>
        <span className="text-silver-300">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
        {/* ── galería ── */}
        {/* self-start + items-start: si la columna de compra es más alta (descripción larga),
            la fila del grid se estira y la foto perdía el 4/5 al estirarse a esa altura */}
        <div className="flex flex-col-reverse gap-3 md:flex-row md:items-start lg:self-start">
          <ul className="flex gap-2 md:flex-col">
            {product.images.map((src, i) => (
              <li key={src}>
                <button
                  onClick={() => setActive(i)}
                  aria-label={product.videos ? `Ver video ${i + 1}` : `Ver foto ${i + 1}`}
                  className={`relative block aspect-[4/5] w-16 overflow-hidden rounded-media transition-opacity md:w-20 ${
                    active === i ? 'chrome-border opacity-100' : 'opacity-45 hover:opacity-80'
                  }`}
                >
                  <Image src={src} alt="" fill sizes="80px" className="object-cover" />
                  {product.videos?.[i] && (
                    <span className="absolute inset-0 grid place-items-center bg-void/30 text-lg text-bone">▶</span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          <div
            className={`chrome-border relative aspect-[4/5] flex-1 overflow-hidden rounded-media bg-graphite ${product.videos ? '' : 'cursor-zoom-in'}`}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse' || product.videos) return;
              const r = e.currentTarget.getBoundingClientRect();
              setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }}
            onPointerLeave={() => setZoom(null)}
          >
            {product.videos ? (
              // videos: se reproducen en cadena y las miniaturas siguen al video actual
              <VideoCycler
                sources={product.videos}
                posters={product.images}
                index={active}
                onIndexChange={setActive}
                interactiveBars
                label={`${product.name} — video`}
              />
            ) : (
            <AnimatePresence mode="popLayout">
              <motion.div
                key={`${product.id}-${active}`}
                className="absolute inset-0"
                initial={{ opacity: 0, clipPath: 'inset(0% 0% 0% 100%)' }}
                animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: EASE_BRUTAL }}
              >
                <Image
                  src={product.images[active]}
                  alt={`${product.name} — foto ${active + 1}`}
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover transition-transform duration-300 ease-silk"
                  style={zoom ? { transform: 'scale(1.8)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
                />
              </motion.div>
            </AnimatePresence>
            )}
            <Badges product={product} max={4} className={`pointer-events-none absolute left-4 z-10 ${product.videos ? 'top-9' : 'top-4'}`} />
            {product.soldOut && (
              <span className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-bone px-6 py-3 font-grotesk text-label font-bold uppercase text-void">
                Agotado
              </span>
            )}
          </div>
        </div>

        {/* ── compra ── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_SILK, delay: 0.3 }}
          className="lg:sticky lg:top-[calc(var(--header-h)+24px)] lg:self-start"
        >
          {colors.length === 1 && <p className="font-grotesk text-micro uppercase text-silver-500">{product.variant}</p>}
          <h1 className="mt-2 font-sync text-2xl font-bold uppercase leading-[0.95] md:text-5xl">{product.name}</h1>

          {colors.length > 1 && (
            <div className="mt-6">
              <ColorPicker colors={colors} current={product} onPick={pickColor} size="lg" />
            </div>
          )}

          {product.fixedPrice ? (
            <div className="mt-6">
              <FixedPrice product={product} size="detail" />
            </div>
          ) : (
          <>
          {/* precios */}
          <div className="mt-6 flex items-baseline gap-3">
            <span className="font-grotesk text-2xl font-medium tabular-nums md:text-3xl">{formatARS(product.price)}</span>
            {product.compareAt && <s className="font-grotesk text-lg tabular-nums text-silver-600">{formatARS(product.compareAt)}</s>}
          </div>
          {perInstallment && (
            <p className="mt-1 font-grotesk text-sm text-red-500">
              {product.installments} cuotas sin interés de <strong>{formatARS(perInstallment)}</strong>
            </p>
          )}

          {/* bloque transferencia */}
          <div className="relative mt-5 overflow-hidden rounded-sm bg-chrome-x bg-chrome-wide p-3 text-void md:p-4 shadow-chrome-inset animate-chrome-pan">
            <span aria-hidden className="pointer-events-none absolute inset-0 animate-sweep bg-sheen opacity-50" />
            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="mb-2 inline-block rounded-pill bg-void px-2.5 py-1 font-sync text-[11px] font-bold uppercase text-bone">{discountLabel(discount)}</span>
                <p className="font-grotesk text-[11px] font-bold uppercase tracking-[0.16em]">Pagando con transferencia, Mercado Pago o efectivo</p>
              </div>
              <span className="font-sync text-xl font-bold tabular-nums sm:text-2xl md:text-4xl">{formatARS(final)}</span>
            </div>
            <p className="relative mt-3 border-t border-void/20 pt-2 font-grotesk text-[11px] font-bold uppercase tracking-[0.14em]">
              Ahorrás {formatARS(product.price - final)}
              {product.promoId && ' · También entra en el Sector 2x1'}
            </p>
          </div>

          </>
          )}

          {/* medios de pago */}
          <div className="mt-6">
            <p className="mb-3 font-grotesk text-micro uppercase text-silver-500">Medios de pago</p>
            <PaymentMethods fixed={product.fixedPrice} />
          </div>

          <p className="mt-6 font-grotesk text-sm leading-relaxed text-silver-300">{product.description}</p>
          {details.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {details.map((d) => (
                <li key={d} className="flex gap-2 font-grotesk text-sm text-silver-300">
                  <span className="text-silver-600">—</span>
                  {d}
                </li>
              ))}
            </ul>
          )}
          {measures.length > 0 && <SizeGuide name={product.name} measures={measures} initial={Object.values(sizes)[0]} />}

          {parts && parts.length > 0 && (
            <div className="mt-5 border-y border-silver-800 py-4">
              <p className="mb-3 font-grotesk text-micro uppercase text-silver-500">Incluye</p>
              <ul className="space-y-2">
                {parts.map((p) => (
                  <li key={p.id}>
                    <Link href={`/producto/${p.slug}`} className="flex items-center gap-3 hover:text-silver-100">
                      <span className="relative aspect-[4/5] w-10 overflow-hidden rounded-media">
                        <Image src={p.images[0]} alt="" fill sizes="40px" className="object-cover" />
                      </span>
                      <span className="font-grotesk text-sm uppercase tracking-[0.06em]">{p.name}</span>
                      <s className="ml-auto font-grotesk text-xs text-silver-600">{formatARS(p.price)}</s>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* talles + cantidad + carrito */}
          {!product.soldOut && (
            <div ref={sizeRef} className="mt-6">
              <SizePicker groups={product.sizeGroups} value={sizes} onChange={setSizes} size="lg" showLabels />
              <AnimatePresence>
                {tried && !chosen && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 font-grotesk text-xs uppercase tracking-[0.12em] text-bone">
                    ↑ Elegí {product.sizeGroups.length > 1 ? 'los talles' : 'tu talle'}
                  </motion.p>
                )}
              </AnimatePresence>
              {chosen && avail === 0 && inCart > 0 ? (
                <p className="mt-2 font-grotesk text-xs uppercase tracking-[0.12em] text-silver-400">
                  Ya tenés en el carrito todas las unidades de este talle
                </p>
              ) : (
                lowStock && (
                  <p className="mt-2 font-grotesk text-xs uppercase tracking-[0.12em] text-silver-400">
                    {sizeMax === 1 ? 'Última unidad en este talle' : `Últimas ${sizeMax} unidades en este talle`}
                  </p>
                )
              )}
            </div>
          )}

          <div ref={buyRef} className="mt-6 flex gap-3">
            <div className="flex items-center border border-silver-700">
              <button onClick={() => setQty(Math.max(1, shownQty - 1))} className="px-4 py-4 hover:bg-graphite" aria-label="Restar">−</button>
              <span className="w-8 text-center font-grotesk tabular-nums">{shownQty}</span>
              <button
                onClick={() => setQty(Math.min(avail, shownQty + 1))}
                disabled={shownQty >= avail}
                className="px-4 py-4 hover:bg-graphite disabled:cursor-not-allowed disabled:text-silver-700 disabled:hover:bg-transparent"
                aria-label="Sumar"
              >
                +
              </button>
            </div>
            <button
              onClick={onAdd}
              disabled={product.soldOut || (!!chosen && avail === 0)}
              className="group relative flex-1 overflow-hidden rounded-sm bg-bone font-grotesk text-label font-bold uppercase text-void transition-colors hover:bg-silver-100 disabled:cursor-not-allowed disabled:bg-silver-800 disabled:text-silver-500"
            >
              <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-sheen group-hover:animate-sweep" />
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={product.soldOut ? 'sin' : justAdded ? 'ok' : 'add'}
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -14, opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_SILK }}
                  className="relative inline-block"
                >
                  {product.soldOut ? 'Sin stock' : justAdded ? '✓ Agregado' : 'Agregar al carrito'}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>

          <a
            href={wa(`¡Hola Narel! Quiero consultar por: ${product.name} (${product.variant})${chosen ? ` — talle ${chosen}` : ''}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-3 rounded-sm border border-silver-700 py-3.5 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone"
          >
            <WhatsAppIcon className="h-5 w-5" />
            Consultar por WhatsApp
          </a>

          <div className="mt-8 border-t border-silver-800 pt-6">
            <p className="mb-3 font-grotesk text-micro uppercase text-silver-500">Medios de envío</p>
            <ShippingInfo />
            <p className="mb-3 mt-6 font-grotesk text-micro uppercase text-silver-500">Calculá el costo de envío</p>
            <ShippingCalculator price={final * qty} />
          </div>

          <div className="mt-8 border-t border-silver-800 pt-6">
            <TrustBadges />
          </div>
        </motion.div>
      </div>

      {/* celular: barra de compra fija */}
      <AnimatePresence>
        {showBar && (
          <motion.div
            key="buybar"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.45, ease: EASE_SILK }}
            className="fixed inset-x-0 bottom-0 z-[70] flex items-center gap-3 border-t border-silver-800 bg-void/95 px-4 py-3 backdrop-blur-sm lg:hidden"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-grotesk text-[11px] uppercase tracking-[0.08em] text-silver-400">{product.name}</p>
              <p className="font-sync text-base font-bold tabular-nums">
                {formatARS(final)} <span className="font-grotesk text-[10px] font-normal text-silver-500">{product.fixedPrice ? 'promo' : 'transf. / MP'}</span>
              </p>
            </div>
            <motion.button
              onClick={barAction}
              disabled={!!chosen && avail === 0 && !justAdded}
              whileTap={{ scale: 0.95 }}
              className="shrink-0 rounded-pill bg-bone px-5 py-3 font-grotesk text-label font-bold uppercase text-void disabled:bg-silver-800 disabled:text-silver-500"
            >
              {justAdded ? '✓ Agregado' : !chosen ? 'Elegir talle' : avail === 0 ? 'Sin unidades' : 'Agregar'}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
