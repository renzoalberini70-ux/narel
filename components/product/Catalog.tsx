'use client';

import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { PRODUCTS, TRANSFER_DISCOUNT, type Category } from '@/lib/catalog';
import { Reveal } from '@/components/ui/Reveal';
import { ProductCard } from './ProductCard';

const FILTERS: { id: Category | 'all'; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'baggies', label: 'Baggies' },
  { id: 'buzos', label: 'Buzos' },
  { id: 'camperas', label: 'Camperas' },
];

export function Catalog() {
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const items = useMemo(() => (filter === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.category === filter)), [filter]);

  return (
    <section id="catalogo" aria-labelledby="catalogo-title" className="border-t border-silver-900 bg-ink py-20 md:py-28">
      <div className="mx-auto max-w-[1400px] px-4 md:px-8">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-grotesk text-micro uppercase text-silver-500">Drop actual — {PRODUCTS.length} piezas</p>
            <h2 id="catalogo-title" className="text-chrome mt-2 font-gothic text-giant">
              Catálogo
            </h2>
          </div>
          <p className="max-w-xs font-grotesk text-sm text-silver-400 md:text-right">
            Pagando por transferencia tenés <strong className="text-bone">{Math.round(TRANSFER_DISCOUNT * 100)}% OFF</strong> en
            todo el catálogo.
          </p>
        </Reveal>

        {/* filtros con indicador compartido (layoutId) */}
        <LayoutGroup>
          <div role="tablist" aria-label="Filtrar por categoría" className="mt-10 flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className={`relative rounded-pill border px-5 py-2.5 font-grotesk text-label uppercase transition-colors ${
                    active ? 'border-transparent text-void' : 'border-silver-800 text-silver-300 hover:border-silver-500 hover:text-bone'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="filter-pill"
                      className="absolute inset-0 rounded-pill bg-chrome shadow-chrome-inset"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <span className="relative">{f.label}</span>
                </button>
              );
            })}
          </div>

          <motion.div layout className="mt-10 grid grid-cols-2 gap-x-3 gap-y-12 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
            <AnimatePresence mode="popLayout">
              {items.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </AnimatePresence>
          </motion.div>
        </LayoutGroup>
      </div>
    </section>
  );
}
