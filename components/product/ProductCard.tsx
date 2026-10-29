'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import {
  TRANSFER_DISCOUNT,
  discountLabel,
  formatARS,
  transferPrice,
  type Product,
} from '@/lib/catalog';
import { EASE_SILK } from '@/lib/motion';
import { Tilt } from '@/components/ui/Tilt';
import { ProductMedia } from './ProductMedia';

/**
 * PRODUCT CARD — dos precios, jerarquía inequívoca:
 *   1) Lista / tarjeta → tipografía normal, gris claro. Es un precio real, no tachado.
 *   2) Transferencia   → bloque INVERTIDO de cromo (fondo metal, texto negro), con
 *                        chip de % OFF, precio final en Syncopate y "ahorrás". Brillo animado.
 */
export function ProductCard({
  product,
  index = 0,
  discount = TRANSFER_DISCOUNT,
  onAdd,
}: {
  product: Product;
  index?: number;
  discount?: number;
  onAdd?: (p: Product, size: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [size, setSize] = useState<string | null>(null);

  const final = transferPrice(product.price, discount);
  const savings = product.price - final;
  const perInstallment = product.installments ? Math.ceil(product.price / product.installments / 10) * 10 : null;
  const href = `/producto/${product.slug}`;

  return (
    <motion.article
      layout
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
            <ProductMedia product={product} hovered={hovered} priority={index < 4} />
          </Link>

          {/* badges */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col items-start gap-2">
            {product.isNew && (
              <span className="rounded-pill bg-chrome px-3 py-1 font-grotesk text-micro font-bold uppercase text-void shadow-chrome-inset">
                Nuevo
              </span>
            )}
            {product.promoId && (
              <span className="rounded-pill border border-bone/80 bg-void/70 px-3 py-1 font-grotesk text-micro font-bold uppercase text-bone">
                Entra en 2x1
              </span>
            )}
          </div>

          {product.soldOut && (
            <span className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-bone px-5 py-2.5 font-grotesk text-label font-bold uppercase text-void">
              Agotado
            </span>
          )}

          {/* selector de talle: sube desde abajo en hover (desktop) */}
          {!product.soldOut && (
            <AnimatePresence>
              {hovered && (
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: '0%' }}
                  exit={{ y: '100%' }}
                  transition={{ duration: 0.45, ease: EASE_SILK }}
                  className="absolute inset-x-0 bottom-0 z-10 hidden border-t border-silver-700 bg-void/90 p-3 md:block"
                >
                  <SizeRow product={product} size={size} onSelect={setSize} />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </Tilt>

      {/* ── info ── */}
      <div className="flex flex-1 flex-col pt-4">
        <Link href={href} className="block">
          <h3 className="font-grotesk text-sm font-medium uppercase tracking-[0.08em] text-bone transition-colors group-hover:text-silver-100">
            {product.name}
          </h3>
          <p className="mt-1 font-grotesk text-micro uppercase text-silver-500">{product.variant}</p>
        </Link>

        {/* talles en mobile (siempre visibles) */}
        {!product.soldOut && (
          <div className="mt-3 md:hidden">
            <SizeRow product={product} size={size} onSelect={setSize} />
          </div>
        )}

        {/* 1) precio de lista */}
        <div className="mt-4 flex items-baseline justify-between gap-2">
          <span className="font-grotesk text-micro uppercase text-silver-500">Lista / tarjeta</span>
          <span className="font-grotesk text-base font-medium tabular-nums text-silver-200">{formatARS(product.price)}</span>
        </div>
        {perInstallment && (
          <p className="mt-0.5 text-right font-grotesk text-[11px] text-silver-500">
            {product.installments} cuotas sin interés de {formatARS(perInstallment)}
          </p>
        )}

        {/* 2) precio transferencia — bloque invertido cromado */}
        <div
          className={`relative mt-3 overflow-hidden rounded-sm bg-chrome-x bg-chrome-wide p-3 text-void shadow-chrome-inset ${
            product.soldOut ? 'opacity-40 grayscale' : 'animate-chrome-pan'
          }`}
        >
          {!product.soldOut && (
            <span aria-hidden className="pointer-events-none absolute inset-0 animate-sweep bg-sheen mix-blend-overlay" />
          )}
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex flex-col gap-1">
              <span className="w-fit rounded-pill bg-void px-2 py-0.5 font-sync text-[10px] font-bold uppercase text-bone">
                {discountLabel(discount)}
              </span>
              <span className="font-grotesk text-[10px] font-bold uppercase tracking-[0.18em]">Transferencia</span>
            </span>
            <span className="font-sync text-xl font-bold leading-none tabular-nums md:text-2xl">{formatARS(final)}</span>
          </div>
          <p className="relative mt-2 border-t border-void/20 pt-1.5 font-grotesk text-[10px] font-bold uppercase tracking-[0.14em]">
            Ahorrás {formatARS(savings)}
          </p>
        </div>

        {/* CTA */}
        <button
          type="button"
          disabled={product.soldOut || !size}
          onClick={() => size && onAdd?.(product, size)}
          className="mt-3 rounded-pill border border-silver-600 py-3 font-grotesk text-label uppercase text-bone transition-colors duration-300 hover:border-bone hover:bg-bone hover:text-void disabled:cursor-not-allowed disabled:border-silver-800 disabled:text-silver-600 disabled:hover:bg-transparent"
        >
          {product.soldOut ? 'Sin stock' : size ? `Agregar · talle ${size}` : 'Elegí tu talle'}
        </button>
      </div>
    </motion.article>
  );
}

function SizeRow({
  product,
  size,
  onSelect,
}: {
  product: Product;
  size: string | null;
  onSelect: (s: string) => void;
}) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Talles">
      {product.sizes.map((s) => {
        const out = product.soldOutSizes?.includes(s);
        const active = size === s;
        return (
          <li key={s}>
            <button
              type="button"
              disabled={out}
              aria-pressed={active}
              onClick={(e) => {
                e.preventDefault();
                onSelect(s);
              }}
              className={`relative min-w-9 rounded-pill border px-2.5 py-1.5 font-grotesk text-[11px] font-medium uppercase tabular-nums transition-colors ${
                active
                  ? 'border-transparent bg-chrome text-void'
                  : 'border-silver-700 text-silver-200 hover:border-bone hover:text-bone'
              } ${out ? 'cursor-not-allowed text-silver-700 line-through hover:border-silver-700 hover:text-silver-700' : ''}`}
            >
              {s}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
