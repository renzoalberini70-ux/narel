import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection, SellerData } from '@/components/legal/LegalPage';
import { getStorefront } from '@/lib/db';
import { formatARS } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Términos y condiciones — Narel',
  description: 'Condiciones de compra en la tienda online de Narel.',
};

export default async function TerminosPage() {
  const { settings } = await getStorefront();
  const pct = Math.round(settings.transferDiscount * 100);
  return (
    <LegalPage kicker="Políticas" title="Términos" updated="noviembre de 2026">
      <LegalSection title="Quiénes somos">
        <p>Esta tienda online pertenece a Narel. Los datos del vendedor son:</p>
        <SellerData />
      </LegalSection>

      <LegalSection title="Precios">
        <p>
          Todos los precios están en pesos argentinos y son precios finales. Abonando por transferencia o en efectivo tenés un {pct}% de descuento. Los combos
          del Sector 2x1 aplican sólo con esos medios de pago.
        </p>
        <p>Los precios y promociones pueden cambiar sin aviso, pero respetamos el precio que figuraba al momento de hacer tu pedido.</p>
      </LegalSection>

      <LegalSection title="Cómo se hace un pedido">
        <p>
          Al confirmar el carrito, el pedido queda registrado con un código y te contactamos por WhatsApp para coordinar el pago. El pedido se confirma cuando
          recibimos el pago. Si una prenda se queda sin stock antes de eso, te avisamos y te devolvemos lo que hayas abonado.
        </p>
      </LegalSection>

      <LegalSection title="Medios de pago">
        <p>
          Transferencia bancaria, efectivo en el local, Mercado Pago y tarjetas de débito y crédito (hasta {settings.maxInstallments} cuotas sin interés).
        </p>
      </LegalSection>

      <LegalSection title="Envíos y retiro">
        <p>
          Enviamos a todo el país por Correo Argentino y Vía Cargo. El costo del envío se muestra antes de confirmar el pedido. El envío es gratis en compras
          desde {formatARS(settings.freeShippingFrom)}, con el descuento ya aplicado. También podés retirar sin costo en el local, en San Martín 2029, Santa Fe.
        </p>
        <p>Los plazos de entrega dependen del correo y de la zona. Al despachar te enviamos el código de seguimiento.</p>
      </LegalSection>

      <LegalSection title="Cambios, fallas y arrepentimiento">
        <p>
          Están explicados en la <Link href="/cambios" className="text-bone underline underline-offset-4">política de cambios y devoluciones</Link>. El
          derecho de arrepentimiento (10 días corridos desde la entrega, art. 34 de la Ley 24.240) se puede ejercer desde el{' '}
          <Link href="/arrepentimiento" className="text-bone underline underline-offset-4">botón de arrepentimiento</Link>.
        </p>
      </LegalSection>

      <LegalSection title="Fotos y talles">
        <p>
          Las fotos son de las prendas reales, pero el color puede variar levemente según la pantalla. Ante dudas con el talle, escribinos antes de comprar.
        </p>
      </LegalSection>

      <LegalSection title="Legislación aplicable">
        <p>
          Estos términos se rigen por las leyes de la República Argentina, en particular la Ley 24.240 de Defensa del Consumidor. Ante cualquier reclamo podés
          escribirnos o acudir a la Dirección de Defensa del Consumidor de tu provincia o a Ventanilla Federal (argentina.gob.ar/produccion/defensadelconsumidor).
        </p>
      </LegalSection>
    </LegalPage>
  );
}
