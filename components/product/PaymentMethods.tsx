import { FREE_SHIPPING_FROM, PAYMENT_METHODS, SHIPPING_METHODS, formatARS } from '@/lib/catalog';

/** Medios de pago como chips técnicos (sin logos de marca, coherente con la estética). */
export function PaymentMethods({ compact = false }: { compact?: boolean }) {
  return (
    <ul className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
      {PAYMENT_METHODS.map((m) => (
        <li
          key={m.id}
          className={`flex flex-col gap-0.5 rounded-sm px-3 py-2 ${
            m.highlight ? 'bg-chrome-x bg-chrome-wide text-void shadow-chrome-inset' : 'border border-silver-800 bg-carbon text-bone'
          }`}
        >
          <span className="font-grotesk text-[11px] font-bold uppercase tracking-[0.14em]">{m.label}</span>
          <span className={`font-grotesk text-[10px] uppercase tracking-[0.1em] ${m.highlight ? 'text-void/75' : 'text-silver-500'}`}>{m.detail}</span>
        </li>
      ))}
    </ul>
  );
}

export function ShippingInfo() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-grotesk text-sm text-silver-300">Envíos a todo el país</span>
        <span className="rounded-pill bg-bone px-3 py-1 font-grotesk text-[10px] font-bold uppercase tracking-[0.14em] text-void">
          Envío gratis desde {formatARS(FREE_SHIPPING_FROM)}
        </span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {SHIPPING_METHODS.map((s) => (
          <li key={s} className="rounded-sm border border-silver-800 px-3 py-1.5 font-grotesk text-[11px] uppercase tracking-[0.12em] text-silver-300">
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}
