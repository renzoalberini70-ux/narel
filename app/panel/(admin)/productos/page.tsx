import Link from 'next/link';
import { readDb, isPublished } from '@/lib/db';
import { normName, sellableStock } from '@/lib/store-types';
import { Empty, PageHeader, btn, cls } from '@/components/panel/ui';
import { StockTable, type StockRow } from '@/components/panel/products/StockTable';
import { ExportStockButton } from '@/components/panel/products/ExportStockButton';

const FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'reponer', label: 'Para reponer' },
  { id: 'agotados', label: 'Sin stock' },
  { id: 'ocultos', label: 'No se ven en la tienda' },
  { id: 'sinfotos', label: 'Sin fotos' },
] as const;

export default async function ProductosPage({ searchParams }: { searchParams: { q?: string; cat?: string; filtro?: string } }) {
  const db = await readDb();
  const q = normName(searchParams.q ?? '');
  const cat = searchParams.cat ?? '';
  const filtro = FILTERS.some((f) => f.id === searchParams.filtro) ? searchParams.filtro! : 'todos';
  const low = db.settings.lowStockThreshold;

  const rows: StockRow[] = db.products
    .filter((p) => !cat || p.category === cat)
    .filter((p) => !q || normName(`${p.name} ${p.variant} ${p.sku ?? ''}`).includes(q))
    .filter((p) => {
      const n = sellableStock(p);
      if (filtro === 'reponer') return n <= low;
      if (filtro === 'agotados') return n === 0;
      if (filtro === 'ocultos') return !isPublished(p, db);
      if (filtro === 'sinfotos') return p.images.length === 0;
      return true;
    })
    .map((p) => {
      const category = db.categories.find((c) => c.id === p.category);
      const why = !p.visible ? 'Oculto' : p.images.length === 0 ? 'Sin fotos' : category && !category.visible ? 'Sección oculta' : '';
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        variant: p.variant,
        image: p.images[0],
        categoryLabel: category?.label ?? p.category,
        price: p.price,
        sizeGroups: p.sizeGroups,
        stock: p.stock,
        visible: p.visible,
        hiddenReason: why,
      };
    });

  const qs = (patch: Record<string, string>) => {
    const params = new URLSearchParams({ ...(searchParams.q ? { q: searchParams.q } : {}), ...(cat ? { cat } : {}), ...(filtro !== 'todos' ? { filtro } : {}), ...patch });
    for (const [k, v] of Array.from(params.entries())) if (!v || v === 'todos') params.delete(k);
    const s = params.toString();
    return `/panel/productos${s ? `?${s}` : ''}`;
  };

  return (
    <>
      <PageHeader
        title="Productos y stock"
        subtitle={`${db.products.length} productos. Cambiá el stock directo en la tabla y tocá Guardar en la fila.`}
        actions={
          <>
            <ExportStockButton products={db.products} categories={db.categories} />
            <Link href="/panel/productos/nuevo" className={btn.primary}>+ Nuevo producto</Link>
          </>
        }
      />

      <div className="mb-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.id}
              href={qs({ filtro: f.id })}
              className={cls('border px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em]', filtro === f.id ? 'border-coal bg-coal text-paper' : 'border-coal/20 bg-white hover:border-coal')}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form className="flex flex-wrap gap-2" action="/panel/productos">
          {filtro !== 'todos' && <input type="hidden" name="filtro" value={filtro} />}
          <select name="cat" defaultValue={cat} className="border border-line bg-white px-3 py-2.5 font-grotesk text-[14px]">
            <option value="">Todas las categorías</option>
            {db.categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <input name="q" defaultValue={searchParams.q ?? ''} placeholder="Buscar…" className="min-w-0 flex-1 border border-line bg-white px-4 py-2.5 font-grotesk text-[14px] focus:border-coal focus:outline-none xl:w-60" />
          <button className={btn.outline}>Filtrar</button>
        </form>
      </div>

      {rows.length === 0 ? <Empty title="Sin productos">No hay productos con estos filtros.</Empty> : <StockTable rows={rows} lowThreshold={low} />}
    </>
  );
}
