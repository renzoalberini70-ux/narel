'use client';

import { useRef, useState } from 'react';
import Image from '@/components/ui/SmartImage';
import { Reveal } from '@/components/ui/Reveal';
import { useCart } from '@/lib/cart';
import { formatARS, maxQty, type Product } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';

type Pick = { id?: string; size?: string };

/** Talles que se pueden pedir. */
const sizesOf = (p: Product) => p.sizeGroups[0].sizes.filter((s) => maxQty(p, s) > 0);

/**
 * "Armá tu combo": una prenda de cada combo del Sector 2x1 (1 Boxy + 1 Bermuda) a precio cerrado, elegidas acá mismo.
 * El precio lo arma el carrito (lib/combos.ts): también vale si el cliente agrega las prendas por separado.
 * Sin stock de alguno de los dos grupos, o si el combo no conviene, la sección no aparece.
 */
export function ComboBuilder() {
  const { mix, products, promos } = useStore();
  const { addTogether } = useCart();
  const [picks, setPicks] = useState<[Pick, Pick]>([{}, {}]);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const steps = useRef<(HTMLDivElement | null)[]>([]);

  const groups = [mix?.a, mix?.b].map((id) => products.filter((p) => p.promoId === id && !p.soldOut && p.sizeGroups.length === 1 && sizesOf(p).length > 0));
  if (!mix || groups.some((g) => !g.length)) return null;

  // "Boxys" → "Boxy" para los títulos de cada paso
  const names = [mix.a, mix.b].map((id) => (promos.find((p) => p.id === id)?.title ?? '').replace(/s$/i, ''));
  // arranca con la primera prenda de cada grupo; el talle se marca solo si hay uno
  const chosen = groups.map((g, i) => {
    const product = g.find((p) => p.id === picks[i].id) ?? g[0];
    const sizes = sizesOf(product);
    const size = sizes.length === 1 ? sizes[0] : sizes.find((s) => s === picks[i].size);
    return { product, sizes, size };
  });
  const loose = chosen.reduce((n, c) => n + c.product.price, 0);
  const saving = loose - mix.total;
  if (saving <= 0) return null;

  const pick = (i: number, patch: Pick) => {
    setError('');
    setPicks((all) => all.map((p, k) => (k === i ? { ...p, ...patch } : p)) as [Pick, Pick]);
  };
  const submit = () => {
    const missing = chosen.findIndex((c) => !c.size);
    if (missing >= 0) {
      setTried(true);
      steps.current[missing]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setTried(false);
    setError(addTogether(chosen.map((c) => ({ product: c.product, size: c.size! }))));
  };

  return (
    <section id="arma-tu-combo" aria-labelledby="arma-tu-combo-title" className="relative overflow-hidden bg-void pb-12 pt-4 md:pb-16 md:pt-6">
      <div className="mx-auto max-w-[1400px] px-4 md:px-8">
        <Reveal>
          <div className="chrome-border relative overflow-hidden rounded-media bg-carbon p-5 md:p-8">
            <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p className="font-grotesk text-micro uppercase text-silver-400">Combo {mix.title}</p>
                <h2 id="arma-tu-combo-title" className="mt-2 font-sync text-2xl font-bold uppercase leading-none md:text-4xl">Armá tu combo</h2>
              </div>
              <span className="rounded-pill border border-bone/70 bg-void/70 px-3 py-1.5 font-grotesk text-micro font-bold uppercase text-bone">Efectivo · Transf. · MP</span>
            </header>

            <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_400px] lg:gap-10">
              <div className="min-w-0 space-y-8">
                {chosen.map((c, i) => (
                  <div key={i} ref={(el) => { steps.current[i] = el; }}>
                    <p className="flex items-center gap-3 font-grotesk text-sm font-bold uppercase tracking-[0.1em] text-bone">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-bone font-sync text-xs text-void">{i + 1}</span>
                      Elegí tu {names[i]}
                      {groups[i].length > 2 && <span className="ml-auto text-micro font-normal text-silver-500">{groups[i].length} opciones →</span>}
                    </p>
                    <ul className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-5 mt-4 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-1 md:mx-0 md:scroll-px-0 md:px-0">
                      {groups[i].map((p) => {
                        const on = p.id === c.product.id;
                        return (
                          <li key={p.id} className="w-[94px] shrink-0 snap-start md:w-[124px]">
                            <button type="button" aria-pressed={on} onClick={() => pick(i, { id: p.id, size: undefined })} className="block w-full text-left">
                              <span className={`relative block aspect-[4/5] overflow-hidden rounded-media border-2 bg-white transition-colors ${on ? 'border-bone' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                                <Image src={p.images[0]} alt="" fill sizes="124px" className="object-cover" />
                                {on && <span aria-hidden className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-void text-[11px] text-bone">✓</span>}
                              </span>
                              <span className={`mt-2 block font-grotesk text-[11px] font-bold uppercase leading-tight tracking-[0.04em] ${on ? 'text-bone' : 'text-silver-400'}`}>{p.name}</span>
                              <span className="block font-grotesk text-[10px] uppercase tracking-[0.08em] text-silver-500">{p.variant}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="mr-1 font-grotesk text-micro uppercase text-silver-500">Talle</span>
                      {c.sizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={c.size === s}
                          onClick={() => pick(i, { id: c.product.id, size: s })}
                          className={`min-h-11 min-w-11 rounded-pill border px-4 font-grotesk text-xs font-medium uppercase tabular-nums transition-colors ${c.size === s ? 'border-transparent bg-chrome text-void' : 'border-silver-700 text-silver-200 hover:border-bone hover:text-bone'}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    {tried && !c.size && <p role="alert" className="mt-2 font-grotesk text-xs uppercase tracking-[0.12em] text-bone">↑ Elegí el talle de tu {names[i]}</p>}
                  </div>
                ))}
              </div>

              <div className="border-t border-silver-800 pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                <div className="relative grid grid-cols-2 gap-2.5">
                  {chosen.map((c, i) => (
                    <figure key={i} className="min-w-0">
                      <span className="relative block aspect-[4/5] overflow-hidden rounded-media bg-white">
                        <Image src={c.product.images[0]} alt={`${c.product.name} ${c.product.variant}`} fill sizes="(min-width: 1024px) 180px, 45vw" className="object-cover" />
                      </span>
                      <figcaption className="mt-2 font-grotesk text-[11px] uppercase leading-snug tracking-[0.06em] text-silver-300">
                        {c.product.name} <span className="text-silver-500">· {c.size ? `Talle ${c.size}` : 'Elegí el talle'}</span>
                      </figcaption>
                    </figure>
                  ))}
                  <span aria-hidden className="absolute left-1/2 top-[38%] grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full bg-void font-sync text-lg font-bold text-bone">+</span>
                </div>

                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <span className="block font-grotesk text-micro uppercase text-silver-400">Precio del combo</span>
                    <span className="text-chrome mt-1 block font-sync text-[2.1rem] font-bold leading-none tabular-nums">{formatARS(mix.total)}</span>
                  </div>
                  <div className="text-right">
                    <s className="block font-grotesk text-sm tabular-nums text-silver-500">{formatARS(loose)}</s>
                    <span className="mt-1 block rounded-pill bg-bone px-3 py-1 font-grotesk text-[11px] font-bold uppercase tracking-[0.06em] text-void">Ahorrás {formatARS(saving)}</span>
                  </div>
                </div>
                <button type="button" onClick={submit} className="mt-5 flex min-h-[52px] w-full items-center justify-center rounded-pill bg-bone px-5 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5">
                  Agregar el combo al carrito
                </button>
                {error && <p role="alert" className="mt-3 border border-red-400/40 bg-red-500/10 px-3 py-2 font-grotesk text-xs text-red-200">{error}</p>}
                <p className="mt-3 font-grotesk text-[10px] uppercase leading-relaxed tracking-[0.12em] text-silver-500">
                  Precio promocional en efectivo, transferencia o Mercado Pago. Hasta agotar stock.
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
