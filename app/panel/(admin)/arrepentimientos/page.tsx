import Link from 'next/link';
import { readDb } from '@/lib/db';
import { RETURN_STATUS_LABEL, type ReturnStatus } from '@/lib/store-types';
import { Empty, PageHeader, cls } from '@/components/panel/ui';
import { ReturnCard } from '@/components/panel/ReturnCard';

const TABS: (ReturnStatus | 'todos')[] = ['pendiente', 'en_proceso', 'resuelto', 'rechazado', 'todos'];

export default async function ArrepentimientosPage({ searchParams }: { searchParams: { estado?: string } }) {
  const db = await readDb();
  const estado = (TABS.includes(searchParams.estado as ReturnStatus) ? searchParams.estado : 'pendiente') as ReturnStatus | 'todos';
  const list = db.returns.filter((r) => estado === 'todos' || r.status === estado);
  const count = (t: ReturnStatus | 'todos') => (t === 'todos' ? db.returns.length : db.returns.filter((r) => r.status === t).length);

  return (
    <>
      <PageHeader
        title="Arrepentimientos"
        subtitle={
          <>
            Solicitudes del <a href="/arrepentimiento" target="_blank" className="underline">botón de arrepentimiento</a> de la tienda (obligatorio por Res. 424/2020).
            El cliente tiene 10 días corridos desde que recibe la compra. Respondé dentro de las 24 hs con el código de la solicitud.
          </>
        }
      />
      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/panel/arrepentimientos?estado=${t}`}
            className={cls('border px-4 py-3 font-mono text-[11px] uppercase tracking-[0.16em]', estado === t ? 'border-coal bg-coal text-paper' : 'border-coal/20 bg-white hover:border-coal')}
          >
            {t === 'todos' ? 'Todas' : RETURN_STATUS_LABEL[t]}
            {count(t) > 0 && ` (${count(t)})`}
          </Link>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty title="Nada por acá">{estado === 'pendiente' ? 'No hay solicitudes pendientes.' : 'No hay solicitudes en este estado.'}</Empty>
      ) : (
        <div className="space-y-4">
          {list.map((r) => {
            const order = r.orderCode ? db.orders.find((o) => o.code === r.orderCode) : undefined;
            return <ReturnCard key={r.id} request={r} order={order ? { id: order.id, code: order.code, total: order.total, createdAt: order.createdAt, status: order.status, items: order.items.map((i) => `${i.qty}× ${i.name} · ${i.variant} · ${i.size}`) } : undefined} />;
          })}
        </div>
      )}
    </>
  );
}
