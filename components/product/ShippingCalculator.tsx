'use client';

import { formatARS } from '@/lib/catalog';
import { COURIER_PRICE_TEXT, isCourier } from '@/lib/courier';
import { useShippingQuote } from '@/lib/shipping-quote';
import { useStore } from '@/lib/store-context';

/** Buscador oficial de códigos postales de Correo Argentino. */
const CP_LOOKUP_URL = 'https://www.correoargentino.com.ar/formularios/cpa';

/**
 * Calculador de envío por código postal (ficha de producto).
 * Muestra la provincia detectada y el precio de cada forma de envío que llega a ese código.
 */
export function ShippingCalculator({ price }: { price?: number }) {
  const { settings } = useStore();
  const { cp, setCp, quote, error, loading, calc } = useShippingQuote();
  const pickup = settings.shippingMethods.find((m) => m.pickup);
  const free = price !== undefined && price >= settings.freeShippingFrom;

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          calc(cp);
        }}
        className="flex gap-2"
      >
        <label className="sr-only" htmlFor="cp-calc">Tu código postal</label>
        <input
          id="cp-calc"
          value={cp}
          onChange={(e) => setCp(e.target.value)}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="Tu código postal"
          maxLength={8}
          className="min-w-0 flex-1 border border-silver-700 bg-void px-4 py-3 font-grotesk text-sm text-bone placeholder:text-silver-600 focus:border-bone focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="shrink-0 border border-silver-500 px-5 font-grotesk text-[11px] uppercase tracking-[0.16em] text-bone transition-colors hover:border-bone hover:bg-bone hover:text-void disabled:cursor-wait disabled:opacity-60"
        >
          {loading ? 'Calculando…' : 'Calcular'}
        </button>
      </form>
      <a href={CP_LOOKUP_URL} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-grotesk text-[12px] text-silver-400 underline underline-offset-4 hover:text-bone">
        No sé mi código postal
      </a>

      {error && <p role="alert" className="mt-3 font-grotesk text-[13px] text-red-300">{error}</p>}

      {quote && (
        <div className="mt-4 border border-silver-800" aria-live="polite">
          <p className="border-b border-silver-800 px-4 py-2.5 font-grotesk text-[11px] uppercase tracking-[0.14em] text-silver-400">
            Envíos a {quote.province} · CP {quote.zip}
          </p>
          <ul className="divide-y divide-silver-900">
            {quote.methods.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3 font-grotesk text-sm">
                <span className="text-silver-200">{m.label}</span>
                <span className={`shrink-0 tabular-nums ${free ? 'font-bold text-bone' : 'text-bone'}`}>{isCourier(m.label) ? COURIER_PRICE_TEXT : free ? 'Gratis' : formatARS(m.price)}</span>
              </li>
            ))}
            {pickup && (
              <li className="flex items-center justify-between gap-3 px-4 py-3 font-grotesk text-sm">
                <span className="text-silver-200">{pickup.label}</span>
                <span className="shrink-0 text-bone">Sin costo</span>
              </li>
            )}
          </ul>
          {!free && settings.freeShippingFrom > 0 && (
            <p className="border-t border-silver-800 px-4 py-2.5 font-grotesk text-[12px] text-silver-400">
              Envío gratis en compras desde {formatARS(settings.freeShippingFrom)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
