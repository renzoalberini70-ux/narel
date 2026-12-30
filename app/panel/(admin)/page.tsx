/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { readDb, isPublished } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/session';
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, receiptToReview, sellableStock, stockKey, totalStock } from '@/lib/store-types';
import { Card, Empty, PageHeader, Pill, SectionTitle, StatCard, btn } from '@/components/panel/ui';
import { fmtDateTime, itemsSummary, money } from '@/components/panel/format';
import { AutoRefresh } from '@/components/panel/AutoRefresh';
import { statusTone } from '@/components/panel/orders/status';

export default async function ResumenPage() {
  const { isSuper } = await requireAdmin();
  const db = await readDb();
  const { products, orders, returns, settings, categories } = db;
  const low = settings.lowStockThreshold;

  const published = products.filter((p) => isPublished(p, db));
  const units = products.reduce((a, p) => a + totalStock(p), 0);
  const soldOut = products.filter((p) => sellableStock(p) <= 0);
  const lowStock = products.filter((p) => {
    const n = sellableStock(p);
    return n > 0 && n <= low;
  });
  const noPhotos = products.filter((p) => p.images.length === 0);
  const stockValue = products.reduce((a, p) => a + totalStock(p) * p.price, 0);

  // ventas del mes (pedidos cobrados)
  const now = new Date();
  const monthKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit' }).format(d);
  const thisMonth = monthKey(now);
  const paid = orders.filter((o) => ['pagado', 'despachado', 'entregado'].includes(o.status));
  const monthOrders = paid.filter((o) => monthKey(new Date(o.createdAt)) === thisMonth);
  const monthTotal = monthOrders.reduce((a, o) => a + o.total, 0);
  const monthUnits = monthOrders.reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty, 0), 0);
  const toPrepare = orders.filter((o) => o.status === 'pagado');
  const waiting = orders.filter((o) => o.status === 'esperando_pago');
  const toReview = orders.filter(receiptToReview);
  const pendingReturns = returns.filter((r) => r.status === 'pendiente');

  // más vendidos (histórico de pedidos cobrados)
  const sold = new Map<string, { name: string; variant: string; image?: string; qty: number }>();
  for (const o of paid) for (const i of o.items) {
    const s = sold.get(i.productId) ?? { name: i.name, variant: i.variant, image: i.image, qty: 0 };
    s.qty += i.qty;
    sold.set(i.productId, s);
  }
  const top = Array.from(sold.entries()).sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);

  const restock = [...soldOut, ...lowStock].sort((a, b) => sellableStock(a) - sellableStock(b)).slice(0, 12);
  const catLabel = (id: string) => categories.find((c) => c.id === id)?.label ?? id;

  return (
    <>
      <PageHeader
        title="Resumen"
        actions={
          <>
            <AutoRefresh />
            <Link href="/panel/pedidos/nuevo" className={btn.outline}>+ Cargar venta</Link>
            <Link href="/panel/productos/nuevo" className={btn.primary}>+ Cargar producto nuevo</Link>
          </>
        }
      />

      {toReview.length > 0 && (
        <Link href="/panel/pedidos?estado=atender" className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-amber-400/30 bg-amber-400/10 px-5 py-4 hover:bg-amber-400/20">
          <p className="font-grotesk text-[15px] text-amber-200">
            <strong>{toReview.length} transferencia{toReview.length === 1 ? '' : 's'} para confirmar</strong> — el cliente ya subió el comprobante.
          </p>
          <span className={btn.small}>Revisar</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard value={products.length} label="productos cargados" hint={`${published.length} visibles en la tienda`} />
        <StatCard value={units} label="unidades en stock" hint={`sumando todos los talles · ${money(stockValue)} a precio de lista`} />
        <StatCard value={lowStock.length} label="con últimas unidades" hint={`${low} o menos en total`} tone={lowStock.length ? 'warn' : undefined} />
        <StatCard value={soldOut.length} label="sin stock" hint="se muestran como agotados" tone={soldOut.length ? 'bad' : undefined} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Link href="/panel/pedidos?estado=pagado" className="block hover:outline hover:outline-1 hover:outline-fg">
          <StatCard value={toPrepare.length} label="pedidos para preparar" hint="pagados, falta despachar" tone={toPrepare.length ? 'warn' : undefined} />
        </Link>
        <Link href="/panel/pedidos?estado=esperando_pago" className="block hover:outline hover:outline-1 hover:outline-fg">
          <StatCard value={waiting.length} label="esperando pago" hint="todavía no descuentan stock" />
        </Link>
        <StatCard value={money(monthTotal)} label="vendido este mes" hint={`${monthOrders.length} pedidos · ${monthUnits} prendas`} />
        {isSuper && (
          <Link href="/panel/arrepentimientos" className="block hover:outline hover:outline-1 hover:outline-fg">
            <StatCard value={pendingReturns.length} label="arrepentimientos" hint="pendientes de responder" tone={pendingReturns.length ? 'bad' : undefined} />
          </Link>
        )}
      </div>

      {noPhotos.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-amber-400/30 bg-amber-400/10 px-5 py-4">
          <p className="font-grotesk text-[15px] text-amber-200">
            <strong>{noPhotos.length} producto{noPhotos.length === 1 ? '' : 's'} sin fotos</strong> — no aparecen en la tienda hasta que les cargues al menos una.
          </p>
          <Link href={isSuper ? "/panel/fotos" : "/panel/productos"} className={btn.small}>Subir fotos</Link>
        </div>
      )}

      <div className="mt-4 grid gap-x-10 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle aside={<Link href="/panel/productos?filtro=reponer" className={btn.link}>Ver todos</Link>}>Para reponer</SectionTitle>
          {restock.length === 0 ? (
            <Empty title="Todo con stock">Ningún producto tiene {low} unidades o menos.</Empty>
          ) : (
            <ul className="divide-y divide-edge border-y border-edge">
              {restock.map((p) => {
                const n = sellableStock(p);
                const out = p.sizeGroups.flatMap((g) => g.sizes.filter((s) => (p.stock[stockKey(g.label, s)] ?? 0) <= 0).map((s) => (p.sizeGroups.length > 1 ? `${g.label} ${s}` : s)));
                return (
                  <li key={p.id}>
                    <Link href={`/panel/productos/${p.id}`} className="flex items-center gap-4 py-3 hover:bg-raised">
                      <span className="h-16 w-12 shrink-0 overflow-hidden bg-raised">
                        {p.images[0] && <img src={p.images[0]} alt="" className="h-full w-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-grotesk text-[15px] font-semibold">{p.name}</span>
                        <span className="block truncate font-grotesk text-[13px] text-dim">
                          {p.variant} · {catLabel(p.category)}
                          {out.length > 0 && n > 0 && <> · sin {out.join(', ')}</>}
                        </span>
                      </span>
                      <Pill tone={n === 0 ? 'red' : 'amber'}>{n === 0 ? 'agotado' : `${n} u.`}</Pill>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <SectionTitle aside={<Link href="/panel/pedidos" className={btn.link}>Ver todos</Link>}>Últimos pedidos</SectionTitle>
          {orders.length === 0 ? (
            <Empty title="Sin pedidos todavía">Los pedidos del carrito de la web aparecen solos acá. Las ventas por WhatsApp o en el local las cargás con “+ Cargar venta”.</Empty>
          ) : (
            <ul className="divide-y divide-edge border-y border-edge">
              {orders.slice(0, 7).map((o) => (
                <li key={o.id}>
                  <Link href={`/panel/pedidos?q=${o.code}`} className="flex items-center gap-3 py-3 hover:bg-raised">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-medium">{o.code}</span>
                        <Pill tone={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Pill>
                      </span>
                      {o.items.length > 0 && <span className="mt-0.5 block truncate font-grotesk text-[14px]">{itemsSummary(o.items, false)}</span>}
                      <span className="mt-0.5 block truncate font-grotesk text-[13px] text-dim">
                        {o.customer.name || 'Sin datos del cliente'} · {PAYMENT_LABEL[o.paymentMethod]} · {fmtDateTime(o.createdAt)}
                      </span>
                    </span>
                    <span className="font-grotesk text-[15px] font-semibold tabular-nums">{money(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {top.length > 0 && (
            <>
              <SectionTitle>Más vendidos</SectionTitle>
              <Card>
                <ol className="divide-y divide-edge">
                  {top.map(([id, s], i) => (
                    <li key={id} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="w-5 font-mono text-[12px] text-dim">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-grotesk text-[14px]">
                        <strong>{s.name}</strong> <span className="text-dim">· {s.variant}</span>
                      </span>
                      <span className="font-mono text-[12px]">{s.qty} u.</span>
                    </li>
                  ))}
                </ol>
              </Card>
            </>
          )}
        </section>
      </div>
    </>
  );
}
