'use client';

import { badgesFor, type Product } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';

const TONE = {
  chrome: 'bg-chrome text-void shadow-chrome-inset',
  solid: 'bg-bone text-void',
  outline: 'border border-bone/80 bg-void/75 text-bone',
} as const;

/** Etiquetas: NUEVO (automático por fecha), conjunto, 2x1, % OFF transferencia / Mercado Pago. */
export function Badges({ product, max = 3, compact = false, className = '' }: { product: Product; max?: number; compact?: boolean; className?: string }) {
  const { settings } = useStore();
  return (
    <div className={`flex flex-wrap items-start gap-1.5 ${className}`}>
      {badgesFor(product, settings.transferDiscount, settings.newDays)
        .slice(0, max)
        .map((b) => (
          <span
            key={b.label}
            className={`rounded-pill font-grotesk font-bold uppercase ${compact ? 'px-2 py-0.5 text-[8px] tracking-[0.12em] md:px-2.5 md:py-1 md:text-[10px] md:tracking-[0.14em]' : 'px-2.5 py-1 text-[10px] tracking-[0.14em]'} ${TONE[b.tone]}`}
          >
            {b.label}
          </span>
        ))}
    </div>
  );
}
