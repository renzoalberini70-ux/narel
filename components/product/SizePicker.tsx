'use client';

import type { SizeGroup } from '@/lib/catalog';

/** Selector de talle por grupo (una prenda = 1 grupo; conjunto = campera + baggy). */
export function SizePicker({
  groups,
  value,
  onChange,
  size = 'sm',
  showLabels,
}: {
  groups: SizeGroup[];
  value: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
  size?: 'sm' | 'lg';
  showLabels?: boolean;
}) {
  const labels = showLabels ?? groups.length > 1;
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.label}>
          {labels && <p className="mb-1.5 font-grotesk text-micro uppercase text-silver-500">{g.label}</p>}
          <ul className="flex flex-wrap gap-1 md:gap-1.5" aria-label={`Talles ${g.label}`}>
            {g.sizes.map((s) => {
              const out = g.soldOut?.includes(s);
              const active = value[g.label] === s;
              return (
                <li key={s}>
                  <button
                    type="button"
                    disabled={out}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.preventDefault();
                      onChange({ ...value, [g.label]: s });
                    }}
                    className={`relative rounded-pill border font-grotesk font-medium uppercase tabular-nums transition-colors ${
                      size === 'lg' ? 'min-w-11 px-3 py-2 text-xs md:min-w-12 md:px-4 md:py-2.5 md:text-sm' : 'min-w-7 px-1.5 py-1 text-[10px] md:min-w-9 md:px-2.5 md:py-1.5 md:text-[11px]'
                    } ${active ? 'border-transparent bg-chrome text-void' : 'border-silver-700 text-silver-200 hover:border-bone hover:text-bone'} ${
                      out ? 'cursor-not-allowed !border-silver-900 !text-silver-700 line-through' : ''
                    }`}
                  >
                    {s}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** "Campera L / Baggy 42" o "42" si es un solo grupo. Null si falta elegir algún grupo. */
export function sizeLabel(groups: SizeGroup[], value: Record<string, string>) {
  if (groups.some((g) => !value[g.label])) return null;
  return groups.length === 1 ? value[groups[0].label] : groups.map((g) => `${g.label} ${value[g.label]}`).join(' / ');
}
