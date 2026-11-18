'use client';

import { useState } from 'react';
import type { CategoryDef, HomeConfig, PromoDef } from '@/lib/store-types';
import { deleteCategory, moveCategory, saveCategory, saveHome, savePromos, setCategoryVisible } from '@/app/panel/actions';
import { Toggle, useAction } from './client';
import { Field, SectionTitle, btn, cls, inputCls } from './ui';
import { money } from './format';

type Props = {
  categories: CategoryDef[];
  counts: Record<string, number>;
  home: HomeConfig;
  promos: PromoDef[];
  products: { id: string; label: string; hasVideo: boolean; isSet: boolean }[];
};

const BLOCKS: { key: keyof HomeConfig; label: string; hint: string }[] = [
  { key: 'banner', label: 'Banner 2x1 de entrada', hint: 'La foto grande del principio. Necesita el Sector 2x1 prendido.' },
  { key: 'promos', label: 'Sector 2x1', hint: 'Los combos a precio cerrado.' },
  { key: 'videoDrop', label: 'Drop destacado en video', hint: 'Un producto con videos, con compra directa.' },
  { key: 'featuredSet', label: 'Conjunto destacado', hint: 'Foto editorial + prendas que incluye.' },
  { key: 'catalog', label: 'Catálogo', hint: 'La grilla de productos con filtros.' },
  { key: 'lookbook', label: 'Lookbook', hint: 'Fotos de campaña en scroll horizontal.' },
  { key: 'instagram', label: 'Instagram', hint: 'Tarjeta con el link al perfil.' },
];

export function SectionsView({ categories, counts, home, promos, products }: Props) {
  const { pending, exec } = useAction();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ label: '', sizes: '' });
  const [adding, setAdding] = useState(false);
  const [h, setH] = useState(home);
  const [pr, setPr] = useState(promos);

  const startEdit = (c?: CategoryDef) => {
    setAdding(!c);
    setEditing(c?.id ?? null);
    setDraft({ label: c?.label ?? '', sizes: (c?.sizes ?? []).join(' ') });
  };
  const saveDraft = async () => {
    const r = await exec(() => saveCategory({ id: editing ?? undefined, label: draft.label, sizes: draft.sizes.split(/[\s,·]+/).filter(Boolean) }), editing ? 'Categoría guardada' : 'Categoría creada');
    if (r?.ok) {
      setEditing(null);
      setAdding(false);
    }
  };

  const homeDirty = JSON.stringify(h) !== JSON.stringify(home);
  const promosDirty = JSON.stringify(pr) !== JSON.stringify(promos);

  const editor = (
    <div className="grid gap-4 bg-paper p-4 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
      <Field label="Nombre"><input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} className={inputCls} autoFocus /></Field>
      <Field label="Talles por defecto (separados por espacio)"><input value={draft.sizes} onChange={(e) => setDraft({ ...draft, sizes: e.target.value })} placeholder="S M L XL XXL" className={`${inputCls} uppercase`} /></Field>
      <div className="flex gap-2">
        <button onClick={saveDraft} disabled={pending} className={btn.primary}>Guardar</button>
        <button onClick={() => { setEditing(null); setAdding(false); }} className={btn.link}>Cancelar</button>
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl">
      <SectionTitle aside={!adding && <button onClick={() => startEdit()} className={btn.small}>+ Nueva categoría</button>}>Categorías del catálogo</SectionTitle>
      <p className="mb-4 font-grotesk text-[14px] text-mute">Si apagás una categoría, sus productos dejan de verse en la tienda (no se borran). En el catálogo solo aparecen las que tienen productos.</p>
      <ul className="border border-line bg-white">
        {categories.map((c, i) => (
          <li key={c.id} className={cls('border-b border-line last:border-0', !c.visible && 'bg-paper/60')}>
            <div className="flex items-center gap-4 px-5 py-4">
              <div className="flex flex-col">
                <button onClick={() => exec(() => moveCategory(c.id, -1))} disabled={pending || i === 0} className="font-mono text-[11px] leading-none text-mute hover:text-coal disabled:opacity-20" aria-label="Subir">▲</button>
                <button onClick={() => exec(() => moveCategory(c.id, 1))} disabled={pending || i === categories.length - 1} className="font-mono text-[11px] leading-none text-mute hover:text-coal disabled:opacity-20" aria-label="Bajar">▼</button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-grotesk text-[16px] font-semibold">{c.label}</p>
                <p className="font-grotesk text-[13px] text-mute">
                  {c.visible ? 'Visible' : 'Oculta'} · {counts[c.id] ?? 0} productos · talles {c.sizes.join(' · ') || '—'}
                </p>
              </div>
              <button onClick={() => startEdit(c)} className="font-mono text-[11px] uppercase tracking-[0.12em] hover:underline">Editar</button>
              <button
                onClick={() => confirm(`¿Borrar la categoría “${c.label}”?`) && exec(() => deleteCategory(c.id), 'Categoría borrada')}
                disabled={pending}
                className="font-mono text-[11px] uppercase tracking-[0.12em] text-red-700 hover:underline"
              >
                Borrar
              </button>
              <Toggle checked={c.visible} disabled={pending} label={`Mostrar ${c.label}`} onChange={(v) => exec(() => setCategoryVisible(c.id, v), v ? `${c.label} visible` : `${c.label} oculta`)} />
            </div>
            {editing === c.id && editor}
          </li>
        ))}
        {adding && <li>{editor}</li>}
      </ul>

      <SectionTitle>Página de inicio</SectionTitle>
      <ul className="border border-line bg-white">
        {BLOCKS.map((b) => (
          <li key={b.key} className="border-b border-line px-5 py-4 last:border-0">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <p className="font-grotesk text-[16px] font-semibold">{b.label}</p>
                <p className="font-grotesk text-[13px] text-mute">{b.hint}</p>
              </div>
              <Toggle checked={!!h[b.key]} onChange={(v) => setH({ ...h, [b.key]: v })} label={b.label} />
            </div>
            {b.key === 'videoDrop' && h.videoDrop && (
              <select value={h.videoDropId} onChange={(e) => setH({ ...h, videoDropId: e.target.value })} className={`${inputCls} mt-3 !py-2 text-[14px]`}>
                <option value="">— Elegí el producto —</option>
                {products.filter((p) => p.hasVideo || p.id === h.videoDropId).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            )}
            {b.key === 'featuredSet' && h.featuredSet && (
              <select value={h.featuredSetId} onChange={(e) => setH({ ...h, featuredSetId: e.target.value })} className={`${inputCls} mt-3 !py-2 text-[14px]`}>
                <option value="">— Elegí el conjunto —</option>
                {products.filter((p) => p.isSet || p.id === h.featuredSetId).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            )}
          </li>
        ))}
      </ul>
      {homeDirty && (
        <div className="mt-3 flex gap-3">
          <button onClick={() => exec(() => saveHome(h), 'Página de inicio guardada')} disabled={pending} className={btn.primary}>Guardar inicio</button>
          <button onClick={() => setH(home)} className={btn.link}>Descartar</button>
        </div>
      )}

      <SectionTitle>Sector 2x1 · combos</SectionTitle>
      <p className="mb-4 font-grotesk text-[14px] text-mute">Precio cerrado por combo, solo efectivo / transferencia. A cada producto le indicás en su ficha a qué combo entra.</p>
      <div className="space-y-3">
        {pr.map((p, i) => {
          const upd = (patch: Partial<PromoDef>) => setPr(pr.map((x, k) => (k === i ? { ...x, ...patch } : x)));
          return (
            <div key={p.id} className={cls('border border-line bg-white p-5', !p.visible && 'opacity-60')}>
              <div className="mb-4 flex items-center justify-between">
                <p className="font-display text-xl uppercase">{p.qty} {p.title} · {money(p.total)}</p>
                <Toggle checked={p.visible} onChange={(v) => upd({ visible: v })} label={`Mostrar combo ${p.title}`} />
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_1.5fr_90px_140px]">
                <Field label="Título"><input value={p.title} onChange={(e) => upd({ title: e.target.value })} className={inputCls} /></Field>
                <Field label="Bajada"><input value={p.kicker} onChange={(e) => upd({ kicker: e.target.value })} className={inputCls} /></Field>
                <Field label="Prendas"><input type="number" min={1} value={p.qty} onChange={(e) => upd({ qty: Number(e.target.value) || 1 })} className={inputCls} /></Field>
                <Field label="Precio combo"><input type="number" min={0} step={500} value={p.total} onChange={(e) => upd({ total: Number(e.target.value) || 0 })} className={inputCls} /></Field>
              </div>
            </div>
          );
        })}
      </div>
      {promosDirty && (
        <div className="mt-3 flex gap-3">
          <button onClick={() => exec(() => savePromos(pr), 'Combos guardados')} disabled={pending} className={btn.primary}>Guardar combos</button>
          <button onClick={() => setPr(promos)} className={btn.link}>Descartar</button>
        </div>
      )}
      <p className="mt-4 font-grotesk text-[13px] text-mute">Acordate de actualizar también los textos de la barra de anuncios en Configuración si cambiás precios.</p>
    </div>
  );
}
