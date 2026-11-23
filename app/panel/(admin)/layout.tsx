import { Sidebar } from '@/components/panel/Sidebar';
import { requireAdmin } from '@/lib/admin/session';
import { readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const db = await readDb();
  // pedidos para atender: pagados para preparar + pedidos de la web esperando que el local responda
  const counts = {
    orders: db.orders.filter((o) => o.status === 'pagado' || (o.status === 'esperando_pago' && o.origin === 'web')).length,
    returns: db.returns.filter((r) => r.status === 'pendiente').length,
  };
  return (
    <div className="lg:flex">
      <Sidebar owner={db.settings.ownerName} counts={counts} />
      <main className="min-w-0 flex-1 px-4 pb-32 pt-8 md:px-10 md:pt-12 xl:px-14">{children}</main>
    </div>
  );
}
