'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BARBER_INSTAGRAM_HANDLE,
  STORE_ADDRESS,
  TATTOO_INSTAGRAM_HANDLE,
  TATTOO_WHATSAPP_DISPLAY,
  BARBER_WHATSAPP_DISPLAY,
  formatARS,
} from '@/lib/catalog';
import { useStore } from '@/lib/store-context';
import { PIERCING_PRICE, PIERCING_PRICE_NOTE } from '@/lib/studio';
import { lockScroll } from '@/lib/scroll';
import { EASE_BRUTAL, EASE_SILK } from '@/lib/motion';
import { WhatsAppIcon } from '@/components/ui/WhatsAppFloat';

type QA = { q: string; a: string; group: 'Tienda' | 'Envíos' | 'Estudio' };

type FaqSettings = { mix?: string; freeShippingFrom: number; maxInstallments: number; transferDiscount: number };

// Política de cambios confirmada por el local (nov 2026). Envío gratis, cuotas y descuento salen del panel → Ajustes.
export const buildFaqs = ({ mix, freeShippingFrom, maxInstallments, transferDiscount }: FaqSettings): QA[] => [
  { group: 'Estudio', q: '¿Cómo pido turno para un piercing?', a: `Escribinos por WhatsApp al ${TATTOO_WHATSAPP_DISPLAY} o por Instagram a ${TATTOO_INSTAGRAM_HANDLE}. Coordinamos día y horario y te contamos qué joyas tenemos disponibles.` },
  { group: 'Estudio', q: '¿Cuánto sale un piercing?', a: `${PIERCING_PRICE}. ${PIERCING_PRICE_NOTE}` },
  { group: 'Estudio', q: '¿Cómo pido turno para tatuarme?', a: `Mandanos por WhatsApp (${TATTOO_WHATSAPP_DISPLAY}) o Instagram (${TATTOO_INSTAGRAM_HANDLE}) tu idea o referencia, la zona del cuerpo y el tamaño aproximado. Con eso te pasamos presupuesto y armamos la fecha.` },
  { group: 'Estudio', q: '¿Los menores se pueden hacer un piercing o tatuaje?', a: 'Sólo con la autorización y presencia de madre, padre o tutor, con DNI de ambos.' },
  { group: 'Estudio', q: '¿Cómo cuido mi piercing nuevo?', a: 'Limpiá la zona con solución fisiológica dos veces por día, no lo toques con las manos sucias, no lo gires y evitá piletas y mar las primeras semanas. Ante cualquier duda, escribinos.' },
  { group: 'Estudio', q: '¿La barbería atiende con turno?', a: `Sí. Pedí tu turno por WhatsApp al ${BARBER_WHATSAPP_DISPLAY} o por Instagram a ${BARBER_INSTAGRAM_HANDLE}. Estamos en el mismo local.` },
  { group: 'Envíos', q: '¿Cómo hacen los envíos?', a: `Enviamos a todo el país por Correo Argentino (a domicilio o a sucursal). Podés calcular el costo con tu código postal en cada producto o en el carrito. Envío gratis desde ${formatARS(freeShippingFrom)}.` },
  { group: 'Envíos', q: '¿Cuánto tarda en llegar?', a: 'En Santa Fe capital, de 24 a 48 hs. En el resto del país, entre 2 y 9 días hábiles según la zona. Al despachar te pasamos el código de seguimiento.' },
  { group: 'Envíos', q: '¿Puedo retirar en el local?', a: `Sí, sin costo. Estamos en ${STORE_ADDRESS}, Santa Fe de la Vera Cruz. Elegí "Retiro en local" al comprar y abonás el total en la web. Te avisamos cuándo está lista.` },
  { group: 'Tienda', q: '¿Qué medios de pago aceptan?', a: `Pagás directo en la web: transferencia, Mercado Pago (dinero en cuenta o transferencia) y efectivo en Pago Fácil o Rapipago con ${Math.round(transferDiscount * 100)}% OFF (las prendas en promo ya tienen su precio promocional y no suman ese descuento), y todas las tarjetas de crédito (hasta ${maxInstallments} cuotas) y débito a precio de lista.` },
  { group: 'Tienda', q: '¿Cómo funciona el Sector 2x1?', a: `Son combos de dos prendas a precio cerrado (2 Baggys, 2 Bermudas o 2 Boxys).${mix ? ` También está el combo ${mix}: una prenda de cada una.` : ''} Podés mezclar modelos y talles dentro del mismo combo. El precio promocional es abonando en efectivo, transferencia o Mercado Pago; con tarjeta se toma el precio de lista, que ves antes de pagar.` },
  { group: 'Tienda', q: '¿Cómo sé qué talle elegir?', a: 'Nuestras prendas tienen calce oversize. Si dudás, escribinos por WhatsApp con tu altura y el talle que usás normalmente y te recomendamos.' },
  { group: 'Tienda', q: '¿Puedo cambiar una prenda?', a: 'Sí, hacemos cambios de talle. La prenda tiene que estar en excelentes condiciones: sin uso, sin lavar y con su etiqueta. Primero nos la enviás o la traés al local y, cuando la recibimos y la revisamos, te enviamos el talle nuevo. El envío del cambio lo paga el cliente. Coordinamos todo por WhatsApp.' },
  { group: 'Tienda', q: '¿Qué pasa si mi prenda tiene una falla?', a: 'Escribinos por WhatsApp con una foto de la falla. Podés elegir el cambio por otra prenda igual o la devolución del dinero, y en ese caso el envío corre por nuestra cuenta.' },
  { group: 'Tienda', q: '¿Las prendas del 2x1 tienen cambio?', a: 'No. Las prendas compradas en combos 2x1 o por mayor no tienen cambio de talle. Sí aplican el cambio por falla y el botón de arrepentimiento (10 días corridos desde que la recibís).' },
];

function useFaqs() {
  const { settings, promos, mix } = useStore();
  // Sector 2x1 apagado desde el panel: sin preguntas del 2x1
  const promosOn = promos.some((p) => p.visible);
  return useMemo(() => buildFaqs({ ...settings, mix: mix?.title }).filter((f) => promosOn || !/2x1/i.test(f.q)), [settings, promosOn, mix]);
}

/** Acordeón de preguntas. */
export function FaqList() {
  const [open, setOpen] = useState<number | null>(0);
  const FAQS = useFaqs();
  return (
    <ul className="divide-y divide-silver-800 border-y border-silver-800">
      {FAQS.map((f, i) => {
        const isOpen = open === i;
        return (
          <li key={f.q}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`faq-a-${i}`}
              onClick={() => setOpen(isOpen ? null : i)}
              className="group flex w-full items-start gap-4 py-4 text-left"
            >
              <span className="flex-1">
                <span className="block font-grotesk text-[10px] uppercase tracking-[0.16em] text-silver-500">{f.group}</span>
                <span className="mt-1 block font-grotesk text-sm font-medium text-bone transition-colors group-hover:text-silver-100">{f.q}</span>
              </span>
              <motion.span animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.3 }} className="mt-3 shrink-0 text-xl leading-none text-silver-300" aria-hidden>
                +
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={`faq-a-${i}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.4, ease: EASE_SILK }}
                  className="overflow-hidden"
                >
                  <p className="pb-5 font-grotesk text-sm leading-relaxed text-silver-300">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}

/** Panel lateral de preguntas frecuentes (se abre desde el botón del menú). */
export function FaqPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const FAQS = useFaqs();
  const { settings, wa } = useStore();
  // se monta en <body> para quedar por encima del header fijo y del botón de WhatsApp
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    lockScroll(true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      lockScroll(false);
    };
  }, [open, onClose]);

  // datos estructurados para que Google muestre las preguntas en los resultados
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  if (!mounted) return null;

  return createPortal(
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <AnimatePresence>
        {open && (
          <>
            <motion.div key="faq-scrim" className="fixed inset-0 z-[80] bg-void/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.aside
              key="faq-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="faq-title"
              className="fixed inset-y-0 right-0 z-[90] flex w-full max-w-lg flex-col border-l border-silver-700 bg-void"
              initial={{ x: '100%' }}
              animate={{ x: '0%' }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.6, ease: EASE_BRUTAL }}
            >
              <header className="flex items-center justify-between border-b border-silver-800 px-5 py-4">
                <h2 id="faq-title" className="text-chrome font-brand text-xl uppercase md:text-2xl">
                  Preguntas frecuentes
                </h2>
                <button onClick={onClose} aria-label="Cerrar" className="font-grotesk text-2xl leading-none text-silver-300 hover:text-bone">
                  ×
                </button>
              </header>
              <div data-lenis-prevent className="flex-1 overflow-y-auto px-5 py-4">
                <FaqList />
              </div>
              <footer className="border-t border-silver-800 px-5 py-4">
                <a
                  href={wa('¡Hola Narel! Tengo una consulta.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-3 rounded-pill bg-bone py-3.5 font-grotesk text-label font-bold uppercase text-void"
                >
                  <WhatsAppIcon className="h-5 w-5" />
                  ¿Otra duda? {settings.whatsappDisplay}
                </a>
              </footer>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>,
    document.body,
  );
}
