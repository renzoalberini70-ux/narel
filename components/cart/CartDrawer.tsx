'use client';

import Image from '@/components/ui/SmartImage';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useCart } from '@/lib/cart';
import { discountLabel, formatARS, MAX_QTY, transferPrice } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { lockScroll } from '@/lib/scroll';
import { Checkout, newOrderCode } from './Checkout';

/**
 * Carrito lateral → checkout (datos, envío y pago) → el pedido queda registrado en el panel
 * y se abre WhatsApp con el resumen. Si la tienda no tiene medios de envío configurados,
 * vuelve al modo simple: WhatsApp con el detalle y los dos totales.
 */
export function CartDrawer() {
  const { lines, count, subtotal, subtotalTransfer, open, setOpen, setQty, remove, notice, clearNotice } = useCart();
  const { settings, wa } = useStore();
  const FREE_SHIPPING_FROM = settings.freeShippingFrom;
  const discount = settings.transferDiscount;
  // código del pedido: se genera al abrir el carrito y queda registrado en el panel al finalizar
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [done, setDone] = useState<{ url: string; code: string } | null>(null);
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

  const orderText = () =>
    [
      `¡Hola Narel! Quiero hacer este pedido${code ? ` (#${code})` : ''}:`,
      '',
      ...lines.map((l) => `• ${l.qty}x ${l.product.name} (${l.product.variant}) — ${l.size} — ${formatARS(l.product.price * l.qty)}`),
      '',
      `Total lista/tarjeta: ${formatARS(subtotal)}`,
      `Total transferencia/efectivo: ${formatARS(subtotalTransfer)}`,
    ].join('\n');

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

            {notice && step !== 'done' && (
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
                onDone={(url, s) => {
                  setDone({ url, code: s.code });
                  setStep('done');
                }}
              />
            ) : step === 'done' && done ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
                <p className="text-chrome font-brand uppercase text-5xl">¡Listo!</p>
                <p className="font-grotesk text-sm text-silver-300">
                  Tu pedido <strong className="font-mono text-bone">#{done.code}</strong> quedó registrado. Mandanos el mensaje de WhatsApp y te respondemos con el pago.
                </p>
                <a href={done.url} target="_blank" rel="noopener noreferrer" className="rounded-pill bg-bone px-6 py-3 font-grotesk text-label font-bold uppercase text-void">
                  Abrir WhatsApp
                </a>
                <button onClick={() => setOpen(false)} className="font-grotesk text-[11px] uppercase tracking-[0.16em] text-silver-400 hover:text-bone">
                  Seguir viendo
                </button>
              </div>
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
                          <p className="font-grotesk text-micro uppercase text-silver-500">{l.size}</p>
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
                              <p className="font-grotesk text-xs tabular-nums text-silver-400">{formatARS(l.product.price * l.qty)}</p>
                              <p className="text-chrome font-sync text-sm font-bold tabular-nums">{formatARS(transferPrice(l.product.price, discount) * l.qty)}</p>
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
                <div className="flex justify-between font-grotesk text-sm text-silver-300">
                  <span className="uppercase tracking-[0.1em]">Lista / tarjeta</span>
                  <span className="tabular-nums">{formatARS(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between rounded-sm bg-chrome-x bg-chrome-wide px-3 py-2.5 text-void shadow-chrome-inset">
                  <span className="font-grotesk text-[11px] font-bold uppercase tracking-[0.14em]">
                    Transferencia · {discountLabel(discount)}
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
                  <a
                    href={wa(orderText())}
                    onClick={() => registerOrder(code, lines.map((l) => ({ productId: l.productId, size: l.size, qty: l.qty })))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-3 rounded-pill bg-bone py-4 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
                  >
                    Finalizar pedido por WhatsApp
                  </a>
                )}
                <p className="text-center font-grotesk text-[10px] uppercase tracking-[0.14em] text-silver-600">
                  Te respondemos con el link de pago o los datos para transferir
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

/** Modo simple (sin medios de envío configurados): registra el pedido sin frenar la apertura de WhatsApp. */
function registerOrder(code: string, items: { productId: string; size: string; qty: number }[]) {
  if (!code) return;
  const body = JSON.stringify({ code, items });
  try {
    const blob = new Blob([body], { type: 'application/json' });
    if (navigator.sendBeacon?.('/api/pedidos', blob)) return;
  } catch {}
  fetch('/api/pedidos', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
}
