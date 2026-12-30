import Link from 'next/link';
import { readDb } from '@/lib/db';
import { needsAttention, normName, type OrderStatus } from '@/lib/store-types';
import { Empty, PageHeader, btn, cls, tabCls } from '@/components/panel/ui';
import { OrderCard } from '@/components/panel/orders/OrderCard';
import { AutoRefresh } from '@/components/panel/AutoRefresh';
import { RefreshButton } from '@/components/panel/RefreshButton';

type Tab = OrderStatus | 'atender' | 'todos';
const TABS: { id: Tab; label: string }[] = [
  { id: 'atender', label: 'Por atender' },
  { id: 'pagado', label: 'Para preparar' },
  { id: 'esperando_pago', label: 'Esperando pago' },
  { id: 'despachado', label: 'Despachados' },
  { id: 'entregado', label: 'Entregados' },
  { id: 'cancelado', label: 'Cancelados' },
  { id: 'todos', label: 'Todos' },
];

export default async function PedidosPage({ searchParams }: { searchParams: { estado?: string; q?: string } }) {
  const db = await readDb();
  const q = (searchParams.q ?? '').trim();
  const estado = (TABS.some((t) => t.id === searchParams.estado) ? searchParams.estado : q ? 'todos' : 'atender') as Tab;

  const inTab = (o: (typeof db.orders)[number], id: Tab) => id === 'todos' || (id === 'atender' ? needsAttention(o) : o.status === id);
  const count = (id: Tab) => db.orders.filter((o) => inTab(o, id)).length;
  const nq = normName(q);
  const list = db.orders.filter((o) => {
    if (!inTab(o, estado)) return false;
    if (!nq) return true;
    const hay = normName([o.code, o.customer.name, o.customer.phone, o.customer.email, o.customer.dni, o.shipping.tracking, ...o.items.map((i) => i.name)].join(' '));
    return hay.includes(nq) || o.customer.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§');
  });

  const href = (id: string) => `/panel/pedidos?estado=${id}${q ? `&q=${encodeURIComponent(q)}` : ''}`;

  return (
    <>
      <PageHeader
        title="Pedidos"
        subtitle="En “Por atender” están los pagados para preparar y las transferencias, que las marcás pagadas vos cuando ves la plata acreditada. Los que se pagan con Mercado Pago aparecen ahí solos al acreditarse. La lista se actualiza sola. Al pasar a pagado se descuenta el stock; si los cancelás, vuelve."
        actions={
          <>
            <AutoRefresh />
            <RefreshButton />
            <Link href="/panel/pedidos/nuevo" className={btn.primary}>+ Nuevo pedido</Link>
          </>
        }
      />

      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => {
            const n = count(t.id);
            const active = estado === t.id;
            return (
              <Link
                key={t.id}
                href={href(t.id)}
                className={tabCls(active)}
              >
                {t.label}
                {n > 0 && ` (${n})`}
              </Link>
            );
          })}
        </div>
        <form className="flex gap-2" action="/panel/pedidos">
          <input type="hidden" name="estado" value={estado} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar código, nombre, teléfono…"
            className="w-full min-w-0 rounded-lg border border-edge bg-surface px-4 py-3 font-grotesk text-[14px] focus:border-fg focus:outline-none xl:w-72"
          />
          <button className={btn.outline}>Buscar</button>
        </form>
      </div>

      {list.length === 0 ? (
        <Empty title={q ? 'Sin resultados' : 'No hay pedidos acá'}>
          {q ? `Nada coincide con “${q}”.` : 'Cuando entre un pedido en este estado lo vas a ver en esta lista.'}
        </Empty>
      ) : (
        <div className="space-y-4">
          {list.map((o) => (
            <OrderCard key={o.id} order={o} settings={{ transferInfo: db.settings.transferInfo, whatsappDisplay: db.settings.whatsappDisplay }} />
          ))}
        </div>
      )}
    </>
  );
}
