import type { Metadata } from 'next';
import { ReturnForm } from './ReturnForm';

export const metadata: Metadata = {
  title: 'Botón de arrepentimiento — Narel',
  description: 'Solicitá la revocación de tu compra dentro de los 10 días corridos.',
};

export default function ArrepentimientoPage() {
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 md:py-24">
      <p className="font-grotesk text-micro uppercase text-silver-500">Res. 424/2020 · Ley 24.240 art. 34</p>
      <h1 className="text-chrome mt-3 font-brand uppercase text-6xl md:text-7xl">Arrepentimiento</h1>
      <div className="mt-6 space-y-3 font-grotesk text-sm leading-relaxed text-silver-300">
        <p>
          Tenés <strong className="text-bone">10 días corridos</strong> desde que recibiste el producto (o desde la compra, lo que pase último)
          para arrepentirte, sin dar explicaciones y sin costo.
        </p>
        <p>
          Completá el formulario y te damos un <strong className="text-bone">código de solicitud</strong>. Te contactamos para coordinar la devolución
          de la prenda (sin uso y con sus etiquetas) y el reintegro por el mismo medio de pago.
        </p>
      </div>
      <ReturnForm />
    </section>
  );
}
