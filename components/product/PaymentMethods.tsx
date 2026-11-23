/* eslint-disable @next/next/no-img-element */
'use client';

import { PAYMENT_LOGOS, formatARS, paymentMethods } from '@/lib/catalog';
import { useStore } from '@/lib/store-context';

/** Fila compacta de logos de medios de pago (tarjetas de producto). */
export function PaymentLogos({ className = '' }: { className?: string }) {
  return (
    <ul className={`flex items-center gap-2.5 md:gap-3 ${className}`} aria-label="Medios de pago">
      {PAYMENT_LOGOS.map((m) => (
        <li key={m.id}>
          <img src={m.logo} alt={m.label} title={m.label} className="h-3.5 w-auto object-contain md:h-4" loading="lazy" />
        </li>
      ))}
    </ul>
  );
}

/** Medios de pago detallados (ficha / footer): logo + detalle. */
export function PaymentMethods({ compact = false }: { compact?: boolean }) {
  const { settings } = useStore();
  const PAYMENT_METHODS = paymentMethods(settings.transferDiscount, settings.maxInstallments);
  return (
    <ul className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
      {PAYMENT_METHODS.map((m) => (
        <li
          key={m.id}
          className={`flex min-h-[64px] flex-col justify-between gap-1.5 rounded-sm border px-3 py-2.5 ${
            m.highlight ? 'border-silver-400/60 bg-graphite' : 'border-silver-800 bg-carbon'
          }`}
        >
          {m.logo ? (
            <img src={m.logo} alt={m.label} className="h-5 w-auto max-w-[110px] self-start object-contain md:h-6" loading="lazy" />
          ) : (
            <span className="font-grotesk text-[11px] font-bold uppercase tracking-[0.14em] text-bone">{m.label}</span>
          )}
          <span className={`font-grotesk text-[10px] uppercase tracking-[0.1em] ${m.highlight ? 'text-bone' : 'text-silver-500'}`}>{m.detail}</span>
        </li>
      ))}
    </ul>
  );
}

export function ShippingInfo() {
  const { settings } = useStore();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-grotesk text-sm text-silver-300">Envíos a todo el país</span>
        <span className="rounded-pill bg-bone px-3 py-1 font-grotesk text-[10px] font-bold uppercase tracking-[0.14em] text-void">
          Envío gratis desde {formatARS(settings.freeShippingFrom)}
        </span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {settings.shippingMethods.map(({ label: s }) => (
          <li key={s} className="rounded-sm border border-silver-800 px-3 py-1.5 font-grotesk text-[11px] uppercase tracking-[0.12em] text-silver-300">
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}
