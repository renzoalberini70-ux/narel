'use client';

import Link from 'next/link';
import { FixedPrice } from '@/components/product/FixedPrice';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { discountLabel, formatARS, installmentValue, transferPrice, type Product } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { useCart } from '@/lib/cart';
import { EASE_SILK } from '@/lib/motion';
import { Tilt } from '@/components/ui/Tilt';
import { ProductMedia } from './ProductMedia';
import { modelColors } from '@/lib/models';
import { Badges } from './Badges';
import { ColorPicker } from './ColorPicker';
import { SizePicker, sizeLabel } from './SizePicker';

/**
 * PRODUCT CARD — dos precios, jerarquía inequívoca:
 *   1) Lista / tarjeta → tipografía normal, gris claro (tachado "antes" si es conjunto).
 *   2) Transf. / MP    → bloque INVERTIDO de cromo con chip % OFF, precio final y "ahorrás".
 * Agregar al carrito funciona con talle elegido; conjuntos van a la ficha para elegir 2 talles.
 */
export function ProductCard({ product: initial, index = 0, discount: discountProp }: { product: Product; index?: number; discount?: number }) {
  const { settings, gridProducts } = useStore();
  const colors = modelColors(initial, gridProducts);
  const [colorId, setColorId] = useState(initial.id);
  const product = colors.find((c) => c.id === colorId) ?? initial;
  const discount = discountProp ?? settings.transferDiscount;
  const [hovered, setHovered] = useState(false);
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const { add } = useCart();

  const final = transferPrice(product, discount);
  const savings = product.price - final;
  const perInstallment = installmentValue(product);
  const href = `/producto/${product.slug}`;
  const isSet = product.sizeGroups.length > 1;
  const chosen = sizeLabel(product.sizeGroups, sizes);

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      viewport={{ once: true, margin: '-8% 0px' }}
      transition={{ duration: 0.8, ease: EASE_SILK, delay: (index % 4) * 0.08 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      className="group flex flex-col"
    >
      {/* ── media ── */}
      <Tilt max={6} className="aspect-[4/5]">
        <div className="chrome-border relative h-full overflow-hidden rounded-media">
          <Link href={href} aria-label={`${product.name} ${product.variant}`} className="absolute inset-0">
            <ProductMedia product={product} hovered={hovered} priority={index < 2} />
          </Link>

          <Badges product={product} max={2} compact className={`pointer-events-none absolute left-3 z-10 max-w-[85%] ${product.videos && product.videos.length > 1 ? "top-7" : "top-3"}`} />

          {product.soldOut && (
            <span className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-bone px-5 py-2.5 font-grotesk text-label font-bold uppercase text-void">
              Agotado
            </span>
          )}

          {/* talles: suben desde abajo en hover (desktop) */}
          {!product.soldOut && !isSet && (
            <AnimatePresence>
              {hovered && (
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: '0%' }}
                  exit={{ y: '100%' }}
                  transition={{ duration: 0.45, ease: EASE_SILK }}
                  className="absolute inset-x-0 bottom-0 z-10 hidden border-t border-silver-700 bg-void/90 p-3 md:block"
                >
                  <SizePicker groups={product.sizeGroups} value={sizes} onChange={setSizes} />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </Tilt>

      {/* ── info ── */}
      <div className="flex flex-1 flex-col pt-4">
        <Link href={href} className="block">
          <h3 className="font-grotesk text-xs font-medium uppercase tracking-[0.06em] text-bone transition-colors md:text-sm md:tracking-[0.08em] group-hover:text-silver-100">
            {product.name}
          </h3>
          <p className="mt-1 font-grotesk text-[9px] uppercase tracking-[0.16em] text-silver-500 md:text-micro">{product.variant}</p>
        </Link>

        {colors.length > 1 && (
          <div className="mt-2">
            <ColorPicker
              colors={colors}
              current={product}
              onPick={(c) => {
                setColorId(c.id);
                setSizes({});
              }}
            />
          </div>
        )}

        {!product.soldOut && !isSet && (
          <div className="mt-2 md:hidden">
            <SizePicker groups={product.sizeGroups} value={sizes} onChange={setSizes} />
          </div>
        )}

        {/* precio y botón van al pie: así coinciden en toda la fila, aunque una tarjeta tenga colores o un nombre largo */}
        <div className="mt-auto">
        {product.fixedPrice ? (
          <div className="mt-3 md:mt-4">
            <FixedPrice product={product} />
          </div>
        ) : (
        <>
        {/* 1) precio de lista */}
        <div className="mt-3 flex items-baseline justify-between gap-2 md:mt-4">
          <span className="font-grotesk text-[9px] uppercase tracking-[0.16em] text-silver-500 md:text-micro">Lista</span>
          <span className="flex items-baseline gap-2">
            {product.compareAt && <s className="hidden font-grotesk text-xs tabular-nums text-silver-600 sm:inline">{formatARS(product.compareAt)}</s>}
            <span className="font-grotesk text-sm font-medium tabular-nums text-silver-200 md:text-base">{formatARS(product.price)}</span>
          </span>
        </div>
        {perInstallment && (
          <p className="mt-0.5 text-right font-grotesk text-[9px] text-red-500 md:text-[11px]">
            {product.installments} cuotas s/ interés de {formatARS(perInstallment)}
          </p>
        )}

        {/* 2) precio transferencia — bloque invertido cromado */}
        <div
          className={`relative mt-2 overflow-hidden rounded-sm bg-chrome-x bg-chrome-wide px-2 py-1.5 text-void md:mt-3 md:p-3 shadow-chrome-inset ${
            product.soldOut ? 'opacity-40 grayscale' : 'group-hover:animate-chrome-pan'
          }`}
        >
          {!product.soldOut && <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-sheen opacity-50 group-hover:animate-sweep" />}
          <div className="relative flex items-center justify-between gap-1.5 md:gap-2">
            <span className="flex flex-col gap-0.5 md:gap-1">
              <span className="w-fit rounded-pill bg-void px-1.5 py-px font-sync text-[8px] font-bold uppercase text-bone md:px-2 md:py-0.5 md:text-[10px]">{discountLabel(discount)}</span>
              <span className="font-grotesk text-[8px] font-bold uppercase tracking-[0.14em] md:text-[10px] md:tracking-[0.18em]">Transf. / MP</span>
            </span>
            <span className="font-sync text-[13px] font-bold leading-none tabular-nums sm:text-base md:text-2xl">{formatARS(final)}</span>
          </div>
          <p className="relative mt-2 hidden border-t border-void/20 pt-1.5 font-grotesk text-[10px] font-bold uppercase tracking-[0.14em] md:block">
            Ahorrás {formatARS(savings + (product.compareAt ? product.compareAt - product.price : 0))}
          </p>
        </div>
        </>
        )}
        </div>

        {/* CTA */}
        {isSet ? (
          <Link
            href={href}
            className="mt-2 rounded-pill border border-silver-600 py-2 text-center font-grotesk text-[10px] uppercase tracking-[0.14em] md:mt-3 md:py-3 md:text-label text-bone transition-colors duration-300 hover:border-bone hover:bg-bone hover:text-void"
          >
            Elegir talles
          </Link>
        ) : (
          <button
            type="button"
            disabled={product.soldOut || !chosen}
            onClick={() => chosen && add(product, chosen)}
            className="mt-2 rounded-pill border border-silver-600 py-2 font-grotesk text-[10px] uppercase tracking-[0.14em] md:mt-3 md:py-3 md:text-label text-bone transition-colors duration-300 hover:border-bone hover:bg-bone hover:text-void disabled:cursor-not-allowed disabled:border-silver-800 disabled:text-silver-600 disabled:hover:bg-transparent"
          >
            {product.soldOut ? 'Sin stock' : chosen ? `Agregar · ${chosen}` : 'Elegí talle'}
          </button>
        )}
      </div>
    </motion.article>
  );
}
