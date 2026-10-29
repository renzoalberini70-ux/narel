import { badgesFor, type Product } from '@/lib/catalog';

const TONE = {
  chrome: 'bg-chrome text-void shadow-chrome-inset',
  solid: 'bg-bone text-void',
  outline: 'border border-bone/80 bg-void/75 text-bone',
} as const;

/** Etiquetas: NUEVO (automático por fecha), conjunto, 2x1, % OFF transferencia. */
export function Badges({ product, max = 3, className = '' }: { product: Product; max?: number; className?: string }) {
  return (
    <div className={`flex flex-wrap items-start gap-1.5 ${className}`}>
      {badgesFor(product)
        .slice(0, max)
        .map((b) => (
          <span key={b.label} className={`rounded-pill px-2.5 py-1 font-grotesk text-[10px] font-bold uppercase tracking-[0.14em] ${TONE[b.tone]}`}>
            {b.label}
          </span>
        ))}
    </div>
  );
}
