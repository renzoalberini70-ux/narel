import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection } from '@/components/legal/LegalPage';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Cambios y devoluciones — Narel',
  description: 'Cómo hacer un cambio de talle, qué pasa con una prenda con falla y cuándo podés arrepentirte de la compra.',
};

export default function CambiosPage() {
  return (
    <LegalPage kicker="Políticas" title="Cambios" updated="noviembre de 2026">
      <LegalSection title="Cambio de talle">
        <p>Aceptamos cambios <strong className="text-bone">sólo por talle</strong>, de la misma prenda.</p>
        <p>
          La prenda tiene que estar en <strong className="text-bone">excelentes condiciones</strong>: sin uso, sin lavar y con su etiqueta. Si no cumple
          estas condiciones, no podemos hacer el cambio.
        </p>
        <p>
          Primero nos enviás la prenda, o la traés al local. Cuando la recibimos y la revisamos, te enviamos el talle nuevo (sujeto a stock).
        </p>
        <p>Los envíos de un cambio de talle, de ida y de vuelta, corren por cuenta del cliente.</p>
      </LegalSection>

      <LegalSection title="Prendas con falla">
        <p>
          Si la prenda llegó con una falla de fabricación, escribinos por WhatsApp o a{' '}
          <a href={`mailto:${BUSINESS.email}`} className="text-bone underline underline-offset-4">{BUSINESS.email}</a> con una foto. Podés elegir entre
          el cambio por otra prenda igual o la devolución del dinero.
        </p>
        <p>En este caso, el envío lo pagamos nosotros.</p>
      </LegalSection>

      <LegalSection title="Combos 2x1 y compras por mayor">
        <p>Las prendas compradas en combos 2x1 o por mayor no tienen cambio de talle. Sí aplican el cambio por falla y el derecho de arrepentimiento.</p>
      </LegalSection>

      <LegalSection title="Arrepentimiento de la compra">
        <p>
          Por ley tenés <strong className="text-bone">10 días corridos</strong> desde que recibís la compra para arrepentirte, sin dar explicaciones.
          La prenda tiene que volver sin uso y con sus etiquetas, y te devolvemos el dinero por el mismo medio de pago. Lo podés pedir desde el{' '}
          <Link href="/arrepentimiento" className="text-bone underline underline-offset-4">botón de arrepentimiento</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
