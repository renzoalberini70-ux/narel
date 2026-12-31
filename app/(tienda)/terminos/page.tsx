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
          Todos los precios están en pesos argentinos y son precios finales. Abonando por transferencia o en efectivo tenés un {pct}% de descuento, salvo en las prendas en promo (como las boxys o las bermudas del 2x1), que ya tienen su precio promocional y no
          suman ese descuento. El precio promocional de esas prendas y de los combos del Sector 2x1 aplica sólo con esos medios de pago: con tarjeta o Mercado
          Pago rige el precio de lista, que se muestra antes de confirmar el pedido.
        </p>
        <p>Los precios y promociones pueden cambiar sin aviso, pero respetamos el precio que figuraba al momento de hacer tu pedido.</p>
      </LegalSection>

      <LegalSection title="Cómo se hace un pedido">
        <p>
          El pedido se hace y se paga en la web: al confirmar el carrito queda registrado con un código y pasás a pagar. Con tarjeta, Mercado Pago o efectivo
          (Pago Fácil / Rapipago) el pago se procesa en Mercado Pago y el pedido se confirma solo cuando se acredita. Por transferencia te mostramos los datos
          bancarios y lo confirmamos cuando vemos el dinero acreditado. En la página de tu pedido podés seguir su estado. Si una prenda se queda sin stock antes de
          confirmarlo, te avisamos y te devolvemos lo que hayas abonado.
        </p>
      </LegalSection>

      <LegalSection title="Medios de pago">
        <p>
          Tarjetas de crédito (hasta {settings.maxInstallments} cuotas) y de débito, Mercado Pago, efectivo en Pago Fácil o Rapipago y transferencia bancaria. Los
          pagos con tarjeta los procesa Mercado Pago: nosotros no vemos ni guardamos los datos de tu tarjeta. El cupón de Pago Fácil / Rapipago vence a los 3 días.
        </p>
      </LegalSection>

      <LegalSection title="Envíos y retiro">
        <p>
          Enviamos a todo el país por Correo Argentino. El costo del envío se muestra antes de confirmar el pedido. El envío es gratis en compras
          desde {formatARS(settings.freeShippingFrom)}, con el descuento ya aplicado. También podés retirar sin costo en el local, en San Martín 2029, Santa Fe: si pagás por transferencia podés señar con el 20% y abonar el resto al retirar, o transferir el total; con los demás medios de pago se abona el total al comprar.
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
