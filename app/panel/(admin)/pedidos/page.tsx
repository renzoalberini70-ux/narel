import Link from 'next/link';
import { readDb } from '@/lib/db';
import { normName, type OrderStatus } from '@/lib/store-types';
import { Empty, PageHeader, btn, cls } from '@/components/panel/ui';
import { OrderCard } from '@/components/panel/orders/OrderCard';
import { RefreshButton } from '@/components/panel/RefreshButton';

const TABS: { id: OrderStatus | 'todos'; label: string }[] = [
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
  const estado = (TABS.some((t) => t.id === searchParams.estado) ? searchParams.estado : q ? 'todos' : db.orders.some((o) => o.status === 'pagado') ? 'pagado' : 'todos') as OrderStatus | 'todos';

  const count = (id: OrderStatus | 'todos') => (id === 'todos' ? db.orders.length : db.orders.filter((o) => o.status === id).length);
  const nq = normName(q);
  const list = db.orders.filter((o) => {
    if (estado !== 'todos' && o.status !== estado) return false;
    if (!nq) return true;
    const hay = normName([o.code, o.customer.name, o.customer.phone, o.customer.email, o.customer.dni, o.shipping.tracking, ...o.items.map((i) => i.name)].join(' '));
    return hay.includes(nq) || o.customer.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§');
  });

  const href = (id: string) => `/panel/pedidos?estado=${id}${q ? `&q=${encodeURIComponent(q)}` : ''}`;

  return (
    <>
      <PageHeader
        title="Pedidos"
        subtitle="Los pedidos del carrito de la web entran solos en “Esperando pago”. Al marcarlos como pagados se descuenta el stock; si los cancelás, vuelve."
        actions={
          <>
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
                className={cls(
                  'border px-4 py-3 font-mono text-[11px] uppercase tracking-[0.16em] md:px-5',
                  active ? 'border-coal bg-coal text-paper' : 'border-coal/20 bg-white text-coal hover:border-coal',
                )}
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
            className="w-full min-w-0 border border-line bg-white px-4 py-3 font-grotesk text-[14px] focus:border-coal focus:outline-none xl:w-72"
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
