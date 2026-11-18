import { readDb } from '@/lib/db';
import { usingDefaultPassword } from '@/lib/admin/auth';
import { PageHeader } from '@/components/panel/ui';
import { SettingsForm } from '@/components/panel/SettingsForm';

export default async function ConfiguracionPage() {
  const db = await readDb();
  return (
    <>
      <PageHeader title="Configuración" subtitle="Datos de la tienda, descuentos, envíos y textos. Los cambios se ven en la web al guardar." />
      <SettingsForm key={JSON.stringify(db.settings)} settings={db.settings} defaultPassword={usingDefaultPassword()} />
    </>
  );
}
