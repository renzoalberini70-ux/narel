import { requireSuperadmin } from '@/lib/admin/session';
import { readDb } from '@/lib/db';
import { Card, PageHeader, Pill } from '@/components/panel/ui';
import { SettingsForm } from '@/components/panel/SettingsForm';
import { onlinePaymentsReady, siteUrl } from '@/lib/payments/gateway';
import { mpConfigured, mpSandbox } from '@/lib/payments/mercadopago';

export default async function ConfiguracionPage() {
  await requireSuperadmin(); // solo superadmins: al dueño le da "no encontrado"
  const db = await readDb();
  const ready = onlinePaymentsReady();
  const site = siteUrl();
  return (
    <>
      <PageHeader title="Configuración" subtitle="Datos de la tienda, descuentos, envíos y textos. Los cambios se ven en la web al guardar." />

      <Card className="mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-grotesk text-[15px] font-semibold">Cobro online · Mercado Pago</p>
          {ready ? <Pill tone="dark">{mpSandbox() ? 'Conectado · modo prueba' : 'Conectado'}</Pill> : <Pill tone="amber">No configurado</Pill>}
        </div>
        <p className="mt-2 font-grotesk text-[14px] text-dim">
          {ready
            ? 'La tienda cobra con tarjeta de crédito / débito, Mercado Pago y efectivo (Pago Fácil / Rapipago). Los pagos aprobados pasan solos a “Para preparar”. La transferencia se confirma a mano.'
            : 'Por ahora la tienda solo ofrece transferencia. Para cobrar con tarjeta, Mercado Pago y Pago Fácil / Rapipago faltan las claves en el servidor:'}
        </p>
        {!ready && (
          <ul className="mt-3 list-disc space-y-1 pl-5 font-grotesk text-[13px] text-dim">
            <li>
              <code className="font-mono">MP_ACCESS_TOKEN</code> {mpConfigured() ? '✓' : '— Mercado Pago → Tus integraciones → Credenciales'}
            </li>
            <li>
              <code className="font-mono">PAYMENTS_KEY</code> — se genera con <code className="font-mono">npm run pay:key</code>
            </li>
          </ul>
        )}
        <p className="mt-3 font-grotesk text-[12px] text-dim">
          Avisos de pago (Webhooks, evento “Pagos”): <code className="font-mono">{site}/api/pagos/mercadopago/webhook</code>
        </p>
      </Card>

      <SettingsForm key={JSON.stringify(db.settings)} settings={db.settings} />
    </>
  );
}
