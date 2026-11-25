import type { Metadata } from 'next';
import { LegalPage, LegalSection, SellerData } from '@/components/legal/LegalPage';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Política de privacidad — Narel',
  description: 'Qué datos pedimos al hacer un pedido y para qué los usamos.',
};

export default function PrivacidadPage() {
  const mail = (
    <a href={`mailto:${BUSINESS.email}`} className="text-bone underline underline-offset-4">
      {BUSINESS.email}
    </a>
  );
  return (
    <LegalPage kicker="Políticas" title="Privacidad" updated="noviembre de 2026">
      <LegalSection title="Responsable de los datos">
        <SellerData />
      </LegalSection>

      <LegalSection title="Qué datos pedimos">
        <p>
          Al hacer un pedido te pedimos nombre y apellido, teléfono y, si es con envío, la dirección de entrega. El mail y el DNI son opcionales. Si usás
          el botón de arrepentimiento, también los datos de contacto y el código de tu pedido.
        </p>
      </LegalSection>

      <LegalSection title="Para qué los usamos">
        <p>
          Para preparar y enviar tu pedido, contactarte sobre él, emitir el comprobante y atender cambios o reclamos. No vendemos ni cedemos tus datos.
          Los compartimos únicamente con el correo que hace la entrega y con el medio de pago que elijas, en lo necesario para cada operación.
        </p>
      </LegalSection>

      <LegalSection title="Novedades y promociones">
        <p>
          Podemos usar tu teléfono y tu mail para contarte de lanzamientos, descuentos y promociones de Narel, por WhatsApp o por mail. Si preferís que no
          te escribamos, avisanos y no lo hacemos más.
        </p>
      </LegalSection>

      <LegalSection title="Dónde se guardan">
        <p>
          Los datos se guardan en servidores con acceso restringido. Sólo el personal del local los puede ver, con usuario propio. No guardamos datos de
          tarjetas: los pagos los procesa directamente el medio de pago.
        </p>
      </LegalSection>

      <LegalSection title="Tus derechos">
        <p>
          Podés pedirnos ver, corregir o borrar tus datos escribiendo a {mail}. Te respondemos dentro de los 10 días hábiles (Ley 25.326 de Protección de
          los Datos Personales).
        </p>
        <p className="text-silver-500">
          La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, tiene la atribución de atender las denuncias y reclamos que
          interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>La web sólo guarda en tu navegador lo necesario para que funcione, como el contenido del carrito. No usamos cookies de publicidad.</p>
      </LegalSection>
    </LegalPage>
  );
}
