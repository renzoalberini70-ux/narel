'use client';

import { formatARS, type Product } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';

/**
 * Precio de las prendas de precio fijo (Boxy Promo): "1 x $17.999" y "2 x $29.999".
 * Sin % OFF, sin tachado y sin mencionar la tarjeta: el precio de lista aparece recién al elegir cómo pagar.
 */
export function FixedPrice({ product, size = 'card' }: { product: Product; size?: 'card' | 'detail' }) {
  const { promos } = useStore();
  const promo = promos.find((p) => p.visible && p.id === product.promoId);
  const big = size === 'detail';
  const rows = [{ qty: 1, total: product.price }, ...(promo ? [{ qty: promo.qty, total: promo.total }] : [])];
  return (
    <div
      className={`relative overflow-hidden rounded-sm bg-chrome-x bg-chrome-wide text-void shadow-chrome-inset ${big ? 'animate-chrome-pan p-3 md:p-4' : 'px-2 py-1.5 md:p-3'} ${
        product.soldOut && !big ? 'opacity-40 grayscale' : ''
      }`}
    >
      <dl className={big ? 'space-y-1.5' : 'space-y-1'}>
        {rows.map((r) => (
          <div key={r.qty} className="flex items-baseline justify-between gap-2">
            <dt className={`font-grotesk font-bold uppercase ${big ? 'text-sm tracking-[0.12em] md:text-base' : 'text-[11px] tracking-[0.08em] md:text-sm'}`}>{r.qty} x</dt>
            <dd className={`font-sync font-bold leading-none tabular-nums ${big ? 'text-xl sm:text-2xl md:text-4xl' : 'text-[13px] sm:text-base md:text-2xl'}`}>{formatARS(r.total)}</dd>
          </div>
        ))}
      </dl>
      <p className={`border-t border-void/20 font-grotesk font-bold uppercase leading-snug ${big ? 'mt-3 pt-2 text-[11px] tracking-[0.14em]' : 'mt-1.5 pt-1.5 text-[8px] tracking-[0.06em] md:mt-2 md:text-[10px] md:tracking-[0.1em]'}`}>
        Precio promocional en efectivo, transferencia o Mercado Pago
      </p>
    </div>
  );
}
