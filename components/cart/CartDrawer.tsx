'use client';

import Image from '@/components/ui/SmartImage';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/lib/cart';
import { discountLabel, formatARS, MAX_QTY, transferPrice } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { lockScroll } from '@/lib/scroll';
import { Checkout, newOrderCode } from './Checkout';

/**
 * Carrito lateral → checkout (datos, envío y pago) → el pedido queda registrado en el panel y el
 * cliente paga en la web (Mercado Pago o transferencia, ver Checkout). WhatsApp queda solo para consultas.
 */
export function CartDrawer() {
  const { lines, count, subtotal, subtotalTransfer, quote, open, setOpen, setQty, remove, notice, clearNotice } = useCart();
  const { settings } = useStore();
  const router = useRouter();
  const FREE_SHIPPING_FROM = settings.freeShippingFrom;
  const discount = settings.transferDiscount;
  const hasCombo = quote.applied.length > 0 || !!quote.mixed;
  // con algo en promo se muestra solo el precio promocional: el de tarjeta aparece al elegir cómo pagar
  const hasPromo = hasCombo || quote.fixedList > 0;
  // código del pedido: se genera al abrir el carrito y queda registrado en el panel al finalizar
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  useEffect(() => {
    if (!open) {
      clearNotice();
      return;
    }
    setCode(newOrderCode());
    setStep('cart');
  }, [open, clearNotice]);
  const hasCheckout = settings.shippingMethods.length > 0;
  const toFree = Math.max(0, FREE_SHIPPING_FROM - subtotalTransfer);
  const progress = Math.min(1, subtotalTransfer / FREE_SHIPPING_FROM);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    lockScroll(true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      lockScroll(false);
    };
  }, [open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="scrim"
            className="fixed inset-0 z-[80] bg-void/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            key="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Carrito"
            data-lenis-prevent
            className="fixed inset-y-0 right-0 z-[90] flex w-full max-w-md flex-col border-l border-silver-700 bg-void"
            initial={{ x: '100%' }}
            animate={{ x: '0%' }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.6, ease: EASE_BRUTAL }}
          >
            <header className="flex items-center justify-between border-b border-silver-800 px-5 py-4">
              <h2 className="text-chrome font-brand uppercase text-3xl">Carrito</h2>
              <div className="flex items-center gap-4">
                <span className="font-grotesk text-micro uppercase text-silver-400">{count} prendas</span>
                <button onClick={() => setOpen(false)} aria-label="Cerrar carrito" className="font-grotesk text-2xl leading-none text-silver-300 hover:text-bone">
                  ×
                </button>
              </div>
            </header>

            {/* envío gratis */}
            <div className="border-b border-silver-800 px-5 py-3">
              <p className="font-grotesk text-[11px] uppercase tracking-[0.12em] text-silver-300">
                {toFree > 0 ? <>Te faltan <strong className="text-bone">{formatARS(toFree)}</strong> para envío gratis</> : <strong className="text-bone">¡Tenés envío gratis!</strong>}
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-pill bg-silver-900">
                <motion.div className="h-full bg-chrome-x" animate={{ width: `${progress * 100}%` }} transition={{ ease: EASE_SILK, duration: 0.6 }} />
              </div>
            </div>

            {notice && (
              <div role="status" className="flex items-start gap-3 border-b border-silver-800 bg-graphite px-5 py-3">
                <p className="flex-1 font-grotesk text-xs text-bone">{notice}</p>
                <button onClick={clearNotice} aria-label="Cerrar aviso" className="font-grotesk text-lg leading-none text-silver-400 hover:text-bone">
                  ×
                </button>
              </div>
            )}

            {step === 'checkout' && lines.length > 0 ? (
              <Checkout
                code={code}
                onBack={() => setStep('cart')}
                onDone={(next, external) => {
                  // Mercado Pago es otra web: se va la página entera. La transferencia sigue en /pedido/<código>.
                  if (external) window.location.assign(next);
                  else {
                    router.push(next);
                    setOpen(false);
                  }
                }}
              />
            ) : (
            <>
            <div className="flex-1 overflow-y-auto px-5">
              {lines.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <p className="font-brand uppercase text-4xl text-silver-500">Vacío</p>
                  <p className="font-grotesk text-sm text-silver-400">Todavía no agregaste nada.</p>
                  <button onClick={() => setOpen(false)} className="rounded-pill border border-silver-600 px-5 py-2.5 font-grotesk text-label uppercase hover:bg-bone hover:text-void">
                    Seguir viendo
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-silver-900">
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <motion.li
                        key={l.key}
                        layout
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 30, height: 0 }}
                        className="flex gap-4 py-4"
                      >
                        <Link href={`/producto/${l.product.slug}`} onClick={() => setOpen(false)} className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-media bg-graphite">
                          <Image src={l.product.images[0]} alt="" fill sizes="80px" className="object-cover" />
                        </Link>
                        <div className="flex flex-1 flex-col">
                          <p className="font-grotesk text-sm font-medium uppercase tracking-[0.06em]">{l.product.name}</p>
                          <p className="font-grotesk text-micro uppercase text-silver-500">{[l.product.variant, l.size].filter(Boolean).join(' · ')}</p>
                          {l.qty >= l.max && l.max < MAX_QTY && (
                            <p className="font-grotesk text-[10px] uppercase tracking-[0.12em] text-silver-400">
                              {l.max === 1 ? 'Última unidad' : `Últimas ${l.max} unidades`}
                            </p>
                          )}
                          <div className="mt-auto flex items-end justify-between pt-2">
                            <div className="flex items-center border border-silver-700">
                              <button onClick={() => setQty(l.key, l.qty - 1)} className="px-2.5 py-1 hover:bg-graphite" aria-label="Restar">−</button>
                              <span className="w-7 text-center font-grotesk text-sm tabular-nums">{l.qty}</span>
                              <button
                                onClick={() => setQty(l.key, l.qty + 1)}
                                disabled={l.qty >= l.max}
                                className="px-2.5 py-1 hover:bg-graphite disabled:cursor-not-allowed disabled:text-silver-700 disabled:hover:bg-transparent"
                                aria-label="Sumar"
                              >
                                +
                              </button>
                            </div>
                            <div className="text-right">
                              {(quote.units[l.key] ?? 0) > 0 && (
                                <p className="font-grotesk text-[11px] font-bold uppercase tracking-[0.1em] text-bone">
                                  {quote.units[l.key] < l.qty ? `${quote.units[l.key]} en combo` : 'En combo'}
                                </p>
                              )}
                              {/* lo que quedó fuera del combo va a su precio de siempre */}
                              {l.qty > (quote.units[l.key] ?? 0) && (
                                <>
                                  {!l.product.fixedPrice && <p className="font-grotesk text-xs tabular-nums text-silver-400">{formatARS(l.product.price * (l.qty - (quote.units[l.key] ?? 0)))}</p>}
                                  <p className="text-chrome font-sync text-sm font-bold tabular-nums">{formatARS(transferPrice(l.product, discount) * (l.qty - (quote.units[l.key] ?? 0)))}</p>
                                </>
                              )}
                            </div>
                          </div>
                          <button onClick={() => remove(l.key)} className="mt-1 self-start font-grotesk text-[10px] uppercase tracking-[0.16em] text-silver-600 hover:text-bone">
                            Quitar
                          </button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>

            {lines.length > 0 && (
              <footer className="space-y-3 border-t border-silver-800 px-5 py-5">
                {hasPromo ? (
                  [
                    ...quote.applied.map(({ promo, sets }) => ({ name: `${promo.qty} ${promo.title}`, total: promo.total, sets })),
                    ...(quote.mixed ? [{ name: quote.mixed.mix.title, total: quote.mixed.mix.total, sets: quote.mixed.sets }] : []),
                  ].map(({ name, total, sets }) => (
                    <div key={name} className="flex justify-between font-grotesk text-sm text-silver-300">
                      <span className="uppercase tracking-[0.1em]">
                        {sets > 1 && `${sets} × `}Combo {name}
                      </span>
                      <span className="tabular-nums">{formatARS(total * sets)}</span>
                    </div>
                  ))
                ) : (
                  <div className="flex justify-between font-grotesk text-sm text-silver-300">
                    <span className="uppercase tracking-[0.1em]">Lista / tarjeta</span>
                    <span className="tabular-nums">{formatARS(subtotal)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between rounded-sm bg-chrome-x bg-chrome-wide px-3 py-2.5 text-void shadow-chrome-inset">
                  <span className="font-grotesk text-[11px] font-bold uppercase tracking-[0.14em]">
                    {hasPromo ? 'Efectivo / transferencia / Mercado Pago' : `Transferencia / Mercado Pago · ${discountLabel(discount)}`}
                  </span>
                  <span className="font-sync text-lg font-bold tabular-nums">{formatARS(subtotalTransfer)}</span>
                </div>
                {hasCheckout ? (
                  <button
                    onClick={() => setStep('checkout')}
                    className="flex w-full items-center justify-center gap-3 rounded-pill bg-bone py-4 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
                  >
                    Continuar con el pedido →
                  </button>
                ) : (
                  <p className="border border-silver-800 px-3 py-3 text-center font-grotesk text-xs text-silver-400">
                    Muy pronto vas a poder finalizar la compra acá.
                  </p>
                )}
                <p className="text-center font-grotesk text-[10px] uppercase tracking-[0.14em] text-silver-600">
                  {hasPromo ? 'Precio promocional en efectivo, transferencia o Mercado Pago' : 'Tarjetas · Mercado Pago · Transferencia · Pago Fácil / Rapipago'}
                </p>
              </footer>
            )}
            </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

