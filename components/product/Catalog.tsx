'use client';

import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { isNew, type Category, type PromoId } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { Reveal } from '@/components/ui/Reveal';
import { onePerModel } from '@/lib/models';
import { ProductCard } from './ProductCard';

type Filter = Category | 'all' | 'new' | `promo:${PromoId}`;

/** Evento que dispara el Sector 2x1 para filtrar el catálogo por combo. */
export const FILTER_EVENT = 'narel:filter';

export function Catalog() {
  const [filter, setFilter] = useState<Filter>('all');
  const { gridProducts, categories, promos, settings, wa } = useStore();
  // una tarjeta por modelo: los colores se eligen adentro
  const PRODUCTS = useMemo(() => onePerModel(gridProducts), [gridProducts]);
  const TRANSFER_DISCOUNT = settings.transferDiscount;
  const PROMOS = useMemo(() => promos.filter((p) => p.visible), [promos]);

  // filtros: Todo / Nuevos / primer combo 2x1 con prendas / categorías visibles con prendas
  const FILTERS = useMemo(() => {
    const list: { id: Filter; label: string }[] = [{ id: 'all', label: 'Todo' }];
    if (PRODUCTS.some((p) => isNew(p, Date.now(), settings.newDays))) list.push({ id: 'new', label: 'Nuevos' });
    const promo = PROMOS.find((pr) => PRODUCTS.some((p) => p.promoId === pr.id));
    if (promo) list.push({ id: `promo:${promo.id}`, label: `2x1 ${promo.title}` });
    for (const c of categories) if (c.visible && PRODUCTS.some((p) => p.category === c.id)) list.push({ id: c.id, label: c.label });
    return list;
  }, [PRODUCTS, PROMOS, categories, settings.newDays]);

  useEffect(() => {
    const onFilter = (e: Event) => setFilter((e as CustomEvent<Filter>).detail);
    window.addEventListener(FILTER_EVENT, onFilter);
    return () => window.removeEventListener(FILTER_EVENT, onFilter);
  }, []);

  const items = useMemo(() => {
    // Todo: agrupado por sección, en el orden de las categorías (dentro de cada una, lo más nuevo primero)
    if (filter === 'all') {
      const at = new Map(categories.map((c, i) => [c.id, i]));
      const pos = (c: string) => at.get(c) ?? categories.length;
      return [...PRODUCTS].sort((a, b) => pos(a.category) - pos(b.category));
    }
    if (filter === 'new') return PRODUCTS.filter((p) => isNew(p, Date.now(), settings.newDays));
    if (filter.startsWith('promo:')) return PRODUCTS.filter((p) => p.promoId === filter.slice(6));
    return PRODUCTS.filter((p) => p.category === filter);
  }, [filter, PRODUCTS, categories, settings.newDays]);

  // agrega el filtro de combo dinámicamente si vino desde bermudas/boxys
  const filters = FILTERS.some((f) => f.id === filter)
    ? FILTERS
    : [...FILTERS.slice(0, 3), { id: filter, label: `2x1 ${PROMOS.find((p) => `promo:${p.id}` === filter)?.title ?? ''}` }, ...FILTERS.slice(3)];

  return (
    <section id="catalogo" aria-labelledby="catalogo-title" className="border-t border-silver-900 bg-ink py-20 md:py-28">
      <div className="mx-auto max-w-[1400px] px-4 md:px-8">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="catalogo-title" className="text-chrome font-brand uppercase text-giant">
              Catálogo
            </h2>
          </div>
          <p className="max-w-xs font-grotesk text-sm text-silver-400 md:text-right">
            Pagando por transferencia, Mercado Pago o efectivo tenés <strong className="text-bone">{Math.round(TRANSFER_DISCOUNT * 100)}% OFF</strong> {PRODUCTS.some((p) => p.fixedPrice) ? 'en las prendas con esa etiqueta. Las que están en promo ya tienen su precio promocional.' : 'en todo el catálogo.'}
          </p>
        </Reveal>

        <LayoutGroup>
          <div role="tablist" aria-label="Filtrar" className="mt-10 flex flex-wrap gap-2">
            {filters.map((f) => {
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
                    <motion.span layoutId="filter-pill" className="absolute inset-0 rounded-pill bg-chrome shadow-chrome-inset" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
                  )}
                  <span className="relative">{f.label}</span>
                </button>
              );
            })}
          </div>

          {items.length === 0 ? (
            <div className="mt-10 flex flex-col items-center gap-4 border border-dashed border-silver-800 py-20 text-center">
              <p className="font-brand uppercase text-5xl text-silver-400">Próximamente</p>
              <p className="max-w-sm font-grotesk text-sm text-silver-400">Este combo se arma en el local o por WhatsApp. Escribinos y te mostramos modelos y talles.</p>
              <a href={wa('¡Hola Narel! Quiero armar un combo 2x1.')} target="_blank" rel="noopener noreferrer" className="rounded-pill bg-bone px-6 py-3 font-grotesk text-label font-bold uppercase text-void">
                Armar por WhatsApp
              </a>
            </div>
          ) : (
            <motion.div layout className="mt-10 grid grid-cols-2 gap-x-3 gap-y-12 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
              <AnimatePresence mode="popLayout">
                {items.map((p, i) => (
                  <ProductCard key={p.id} product={p} index={i} />
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </LayoutGroup>
      </div>
    </section>
  );
}
