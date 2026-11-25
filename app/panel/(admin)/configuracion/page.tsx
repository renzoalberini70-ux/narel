import { requireSuperadmin } from '@/lib/admin/session';
import { readDb } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { SettingsForm } from '@/components/panel/SettingsForm';

export default async function ConfiguracionPage() {
  await requireSuperadmin(); // solo superadmins: al dueño le da "no encontrado"
  const db = await readDb();
  return (
    <>
      <PageHeader title="Configuración" subtitle="Datos de la tienda, descuentos, envíos y textos. Los cambios se ven en la web al guardar." />
      <SettingsForm key={JSON.stringify(db.settings)} settings={db.settings} />
    </>
  );
}
