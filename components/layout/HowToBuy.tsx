'use client';

import { motion } from 'framer-motion';
import { discountLabel } from '@/lib/catalog';
import { EASE_SILK } from '@/lib/motion';
import { useStore } from '@/lib/store-context';

/** "Cómo comprar" en 4 pasos (menú del celular): para quien no compra seguido por internet. */
export function HowToBuy({ delay = 0 }: { delay?: number }) {
  const { settings, gridProducts } = useStore();
  const promo = gridProducts.some((p) => p.fixedPrice);
  const off = settings.transferDiscount > 0 ? ` con ${discountLabel(settings.transferDiscount)}` : '';

  const steps = [
    { title: 'Elegí la prenda', text: 'Tocala en el catálogo para ver las fotos, el precio y las medidas.' },
    { title: 'Elegí el talle', text: 'Tocá el talle y después "Agregar al carrito".' },
    { title: 'Abrí el carrito', text: 'Completá tus datos y elegí envío a domicilio o retiro en el local.' },
    { title: 'Pagá', text: `Transferencia o efectivo en Pago Fácil / Rapipago${off}, o con tarjeta y Mercado Pago.${off && promo ? ' Las prendas en promo ya tienen su precio promocional.' : ''}` },
  ];

  return (
    <motion.section
      aria-labelledby="how-to-buy"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: EASE_SILK, delay }}
      className="rounded-sm border border-silver-800 bg-graphite/40 p-4"
    >
      <h2 id="how-to-buy" className="font-grotesk text-micro font-bold uppercase tracking-[0.16em] text-silver-300">
        ¿Cómo comprar?
      </h2>
      <ol className="mt-3 space-y-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-bone font-sync text-[11px] font-bold text-void">{i + 1}</span>
            <p className="font-grotesk text-[13px] leading-snug text-silver-400">
              <strong className="font-bold uppercase tracking-[0.06em] text-bone">{s.title}.</strong> {s.text}
            </p>
          </li>
        ))}
      </ol>
    </motion.section>
  );
}
