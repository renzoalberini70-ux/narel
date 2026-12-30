'use client';

import Image from '@/components/ui/SmartImage';
import type { Product } from '@/lib/catalog';

/** Colores del modelo: la foto de cada uno. Los agotados se pueden ver, pero no comprar. */
export function ColorPicker({ colors, current, onPick, size = 'sm' }: { colors: Product[]; current: Product; onPick: (p: Product) => void; size?: 'sm' | 'lg' }) {
  const big = size === 'lg';
  return (
    <div>
      {big && (
        <p className="mb-2 font-grotesk text-micro uppercase text-silver-500">
          Color: <span className="text-bone">{current.variant}</span>
        </p>
      )}
      <ul className={`flex flex-wrap ${big ? 'gap-3' : 'gap-1.5'}`} aria-label="Colores">
        {colors.map((c) => {
          const active = c.id === current.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-pressed={active}
                aria-label={`Color ${c.variant}${c.soldOut ? ' (agotado)' : ''}`}
                onClick={() => onPick(c)}
                className={`block overflow-hidden rounded-media border text-center font-grotesk uppercase transition-colors ${
                  active ? 'border-bone text-bone' : 'border-silver-800 text-silver-400 hover:border-silver-500'
                } ${big ? 'w-20 text-[11px]' : 'w-12 text-[9px] md:w-14 md:text-[10px]'}`}
              >
                <span className={`relative block aspect-square bg-white ${c.soldOut ? 'opacity-40 grayscale' : ''}`}>
                  <Image src={c.images[0]} alt="" fill sizes={big ? '80px' : '56px'} className="object-cover" />
                </span>
                <span className={`block truncate px-1 ${big ? 'py-1.5' : 'py-1'} ${c.soldOut ? 'line-through' : ''}`}>{c.variant}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
