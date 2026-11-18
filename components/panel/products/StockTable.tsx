'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { sellableStock, stockKey, type SizeGroupDef, type StockMap } from '@/lib/store-types';
import { duplicateProduct, setProductVisible, updateStock } from '@/app/panel/actions';
import { Toggle, useAction, useUnsavedWarning } from '../client';
import { Pill, btn, cls } from '../ui';
import { money } from '../format';

export type StockRow = {
  id: string;
  slug: string;
  name: string;
  variant: string;
  image?: string;
  categoryLabel: string;
  price: number;
  sizeGroups: SizeGroupDef[];
  stock: StockMap;
  visible: boolean;
  hiddenReason: string;
};

export function StockTable({ rows, lowThreshold }: { rows: StockRow[]; lowThreshold: number }) {
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  useUnsavedWarning(dirtyIds.size > 0);
  const mark = (id: string, dirty: boolean) =>
    setDirtyIds((s) => {
      const n = new Set(s);
      if (dirty) n.add(id);
      else n.delete(id);
      return n;
    });

  return (
    <div className="border border-line bg-white">
      {rows.map((r) => (
        <Row key={r.id} row={r} lowThreshold={lowThreshold} onDirty={(d) => mark(r.id, d)} />
      ))}
    </div>
  );
}

function Row({ row: r, lowThreshold, onDirty }: { row: StockRow; lowThreshold: number; onDirty: (d: boolean) => void }) {
  const router = useRouter();
  const { pending, exec } = useAction();
  const [stock, setStock] = useState<StockMap>(r.stock);
  const dirty = r.sizeGroups.some((g) => g.sizes.some((s) => (stock[stockKey(g.label, s)] ?? 0) !== (r.stock[stockKey(g.label, s)] ?? 0)));
  const total = sellableStock({ sizeGroups: r.sizeGroups, stock });

  const set = (k: string, v: number) => {
    const next = { ...stock, [k]: Math.max(0, v) };
    setStock(next);
    onDirty(r.sizeGroups.some((g) => g.sizes.some((s) => (next[stockKey(g.label, s)] ?? 0) !== (r.stock[stockKey(g.label, s)] ?? 0))));
  };

  const save = async () => {
    const res = await exec(() => updateStock(r.id, stock), `Stock de ${r.name} guardado`);
    if (res?.ok) onDirty(false);
  };

  return (
    <div className={cls('flex flex-col gap-4 border-b border-line px-4 py-4 last:border-b-0 xl:flex-row xl:items-center', dirty && 'bg-amber-50')}>
      <Link href={`/panel/productos/${r.id}`} className="flex min-w-0 items-center gap-4 xl:w-[340px] xl:shrink-0">
        <span className="h-16 w-12 shrink-0 overflow-hidden bg-sand">{r.image && <img src={r.image} alt="" className="h-full w-full object-cover" />}</span>
        <span className="min-w-0">
          <span className="block truncate font-grotesk text-[15px] font-semibold hover:underline">{r.name}</span>
          <span className="block truncate font-grotesk text-[13px] text-mute">{r.variant} · {r.categoryLabel}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px]">{money(r.price)}</span>
            {r.hiddenReason && <Pill tone="amber">{r.hiddenReason}</Pill>}
          </span>
        </span>
      </Link>

      <div className="flex flex-1 flex-wrap gap-x-5 gap-y-3">
        {r.sizeGroups.map((g) => (
          <div key={g.label} className="flex flex-wrap items-end gap-1.5">
            {r.sizeGroups.length > 1 && <span className="mb-2 mr-1 font-mono text-[10px] uppercase tracking-[0.12em] text-mute">{g.label}</span>}
            {g.sizes.map((s) => {
              const k = stockKey(g.label, s);
              const v = stock[k] ?? 0;
              return (
                <label key={k} className="flex flex-col items-center">
                  <span className="mb-1 font-mono text-[10px] text-mute">{s}</span>
                  <input
                    type="number"
                    min={0}
                    value={v}
                    onChange={(e) => set(k, Math.floor(Number(e.target.value) || 0))}
                    onFocus={(e) => e.target.select()}
                    className={cls(
                      'w-12 border px-1 py-1.5 text-center font-mono text-[13px] tabular-nums focus:border-coal focus:outline-none',
                      v === 0 ? 'border-red-200 bg-red-50 text-red-700' : 'border-line',
                    )}
                  />
                </label>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-4 xl:shrink-0">
        <Pill tone={total === 0 ? 'red' : total <= lowThreshold ? 'amber' : 'neutral'}>{total} u.</Pill>
        {dirty ? (
          <>
            <button onClick={save} disabled={pending} className={btn.small}>{pending ? '…' : 'Guardar'}</button>
            <button onClick={() => { setStock(r.stock); onDirty(false); }} className="font-mono text-[11px] text-mute hover:text-coal">Deshacer</button>
          </>
        ) : (
          <>
            <Toggle checked={r.visible} disabled={pending} label="Visible en la tienda" onChange={(v) => exec(() => setProductVisible(r.id, v), v ? 'Visible en la tienda' : 'Oculto en la tienda')} />
            <button
              disabled={pending}
              title="Duplicar (para cargar otro color)"
              onClick={async () => {
                const res = await exec(() => duplicateProduct(r.id), 'Copia creada');
                if (res?.ok && 'id' in res) router.push(`/panel/productos/${res.id}`);
              }}
              className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-coal"
            >
              Duplicar
            </button>
            <Link href={`/panel/productos/${r.id}`} className="font-mono text-[11px] uppercase tracking-[0.12em] hover:underline">Editar</Link>
          </>
        )}
      </div>
    </div>
  );
}
