'use client';

import { useState } from 'react';
import type { CategoryDef, PromoDef } from '@/lib/store-types';
import { activeMix, cardPrices, type MixedCombo } from '@/lib/combos';
import { deleteCategory, moveCategory, saveCategory, saveMix, savePromos, setCategoryVisible, setPromosEnabled } from '@/app/panel/actions';
import { Toggle, useAction } from './client';
import { PromoPhotos } from './PromoPhotos';
import { Field, SectionTitle, btn, cls, inputCls } from './ui';
import { money } from './format';

type Props = {
  categories: CategoryDef[];
  counts: Record<string, number>;
  /** Todos los combos, para cambiarles las fotos (dueño y superadmin). */
  promoPhotos: PromoDef[];
  /** Null para el dueño: precio y textos de los combos solo los edita un superadmin. */
  promos: PromoDef[] | null;
  /** Combo mixto: también solo para superadmin. */
  mix?: MixedCombo;
  /** Interruptor general del Sector 2x1 (lo ven el dueño y el superadmin). */
  promosOn: boolean;
};

const pctOf = (v?: number) => Math.round((v ?? 0) * 1000) / 10;

export function SectionsView({ categories, counts, promoPhotos, promos, mix, promosOn }: Props) {
  const { pending, exec } = useAction();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ label: '', sizes: '' });
  const [adding, setAdding] = useState(false);
  const [pr, setPr] = useState(promos ?? []);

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

  const promosDirty = JSON.stringify(pr) !== JSON.stringify(promos ?? []);

  const editor = (
    <div className="grid gap-4 bg-canvas p-4 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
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
      <SectionTitle>Sector 2x1</SectionTitle>
      <div className={cls('mb-2 flex items-center gap-4 rounded-lg border border-edge bg-surface px-5 py-4', !promosOn && 'bg-canvas/60')}>
        <div className="min-w-0 flex-1">
          <p className="font-grotesk text-[16px] font-semibold">{promosOn ? 'Visible en la tienda' : 'Oculto en la tienda'}</p>
          <p className="font-grotesk text-[13px] text-dim">Apagado, no se ve nada del 2x1: ni la sección, ni las etiquetas de las prendas, ni el filtro del catálogo, ni los anuncios de combos.</p>
        </div>
        <Toggle checked={promosOn} disabled={pending} label="Mostrar el Sector 2x1" onChange={(v) => exec(() => setPromosEnabled(v), v ? 'Sector 2x1 visible' : 'Sector 2x1 oculto')} />
      </div>

      {promoPhotos.length > 0 && (
        <>
          <SectionTitle>Fotos de los combos</SectionTitle>
          <p className="mb-4 font-grotesk text-[14px] text-dim">La primera foto es la portada. Si cargás más de una, en la tienda van pasando solas.</p>
          <div className="mb-2 space-y-3">
            {promoPhotos.map((p) => <PromoPhotos key={p.id} promo={p} />)}
          </div>
        </>
      )}

      <SectionTitle aside={!adding && <button onClick={() => startEdit()} className={btn.small}>+ Nueva categoría</button>}>Categorías del catálogo</SectionTitle>
      <p className="mb-4 font-grotesk text-[14px] text-dim">Si apagás una categoría, sus productos dejan de verse en la tienda (no se borran). En el catálogo solo aparecen las que tienen productos.</p>
      <ul className="rounded-lg border border-edge bg-surface">
        {categories.map((c, i) => (
          <li key={c.id} className={cls('border-b border-edge last:border-0', !c.visible && 'bg-canvas/60')}>
            <div className="flex items-center gap-4 px-5 py-4">
              <div className="flex flex-col">
                <button onClick={() => exec(() => moveCategory(c.id, -1))} disabled={pending || i === 0} className="font-mono text-[11px] leading-none text-dim hover:text-fg disabled:opacity-20" aria-label="Subir">▲</button>
                <button onClick={() => exec(() => moveCategory(c.id, 1))} disabled={pending || i === categories.length - 1} className="font-mono text-[11px] leading-none text-dim hover:text-fg disabled:opacity-20" aria-label="Bajar">▼</button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-grotesk text-[16px] font-semibold">{c.label}</p>
                <p className="font-grotesk text-[13px] text-dim">
                  {c.visible ? 'Visible' : 'Oculta'} · {counts[c.id] ?? 0} productos · talles {c.sizes.join(' · ') || '—'}
                </p>
              </div>
              <button onClick={() => startEdit(c)} className="font-grotesk text-micro uppercase hover:underline">Editar</button>
              <button
                onClick={() => confirm(`¿Borrar la categoría “${c.label}”?`) && exec(() => deleteCategory(c.id), 'Categoría borrada')}
                disabled={pending}
                className="font-grotesk text-micro uppercase text-red-400 hover:underline"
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

      {promos && (
        <>
        <SectionTitle>Sector 2x1 · combos</SectionTitle>
        <p className="mb-4 font-grotesk text-[14px] text-dim">Precio cerrado por combo en efectivo / transferencia / Mercado Pago; con tarjeta se suma el recargo. A cada producto le indicás en su ficha a qué combo entra.</p>
        <div className="space-y-3">
          {pr.map((p, i) => {
            const upd = (patch: Partial<PromoDef>) => setPr(pr.map((x, k) => (k === i ? { ...x, ...patch } : x)));
            return (
              <div key={p.id} className={cls('rounded-lg border border-edge bg-surface p-5', !p.visible && 'opacity-60')}>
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
                <label className="mt-4 flex items-center gap-3 font-grotesk text-[14px] text-dim">
                  <Toggle checked={!!p.fixedPrice} onChange={(v) => upd({ fixedPrice: v || undefined })} label={`Precio fijo sin descuento en ${p.title}`} />
                  <span><strong className="text-fg">Precio fijo sin descuento.</strong> El precio de estas prendas ya es el promocional: no llevan el % OFF, tampoco sueltas.</span>
                </label>
                <div className="mt-4 grid gap-4 sm:grid-cols-[140px_140px_1fr] sm:items-end">
                  <Field label="Recargo crédito %"><input type="number" min={0} max={200} step={0.1} value={pctOf(p.creditSurcharge)} onChange={(e) => upd({ creditSurcharge: (Number(e.target.value) || 0) / 100 })} className={inputCls} /></Field>
                  <Field label="Recargo débito %"><input type="number" min={0} max={200} step={0.1} value={pctOf(p.debitSurcharge)} onChange={(e) => upd({ debitSurcharge: (Number(e.target.value) || 0) / 100 })} className={inputCls} /></Field>
                  <p className="pb-2 font-grotesk text-[13px] text-dim">
                    Precio de lista del combo: {money(cardPrices(p.total, p).credit)} con crédito y {money(cardPrices(p.total, p).debit)} con débito. En la tienda se ven solo los precios, nunca el recargo.
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        {promosDirty && (
          <div className="mt-3 flex gap-3">
            <button onClick={() => exec(() => savePromos(pr), 'Combos guardados')} disabled={pending} className={btn.primary}>Guardar combos</button>
            <button onClick={() => setPr(promos ?? [])} className={btn.link}>Descartar</button>
          </div>
        )}
        {mix && <MixEditor mix={mix} promos={promos} promosOn={promosOn} />}
        <p className="mt-4 font-grotesk text-[13px] text-dim">Acordate de actualizar también los textos de la barra de anuncios en Configuración si cambiás precios.</p>
        </>
      )}
    </div>
  );
}

/** Combo mixto: una prenda de cada combo, a precio cerrado. En la tienda es la sección "Armá tu combo". */
function MixEditor({ mix, promos, promosOn }: { mix: MixedCombo; promos: PromoDef[]; promosOn: boolean }) {
  const { pending, exec } = useAction();
  const [d, setD] = useState(mix);
  const key = (x: MixedCombo) => JSON.stringify([x.title, x.total, x.visible, x.creditSurcharge, x.debitSurcharge]);
  const dirty = key(d) !== key(mix);
  const upd = (patch: Partial<MixedCombo>) => setD({ ...d, ...patch });
  const names = [mix.a, mix.b].map((id) => promos.find((p) => p.id === id)?.title ?? id);
  const blocked = !promosOn || !activeMix({ ...d, visible: true }, promos);
  return (
    <div className={cls('mt-3 rounded-lg border border-edge bg-surface p-5', !d.visible && 'opacity-60')}>
      <div className="mb-4 flex items-center justify-between">
        <p className="font-display text-xl uppercase">{d.title} · {money(d.total)}</p>
        <Toggle checked={d.visible} onChange={(v) => upd({ visible: v })} label={`Mostrar combo ${d.title}`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_140px_140px_140px]">
        <Field label="Título"><input value={d.title} onChange={(e) => upd({ title: e.target.value })} className={inputCls} /></Field>
        <Field label="Precio combo"><input type="number" min={0} step={500} value={d.total} onChange={(e) => upd({ total: Number(e.target.value) || 0 })} className={inputCls} /></Field>
        <Field label="Recargo crédito %"><input type="number" min={0} max={200} step={0.1} value={pctOf(d.creditSurcharge)} onChange={(e) => upd({ creditSurcharge: (Number(e.target.value) || 0) / 100 })} className={inputCls} /></Field>
        <Field label="Recargo débito %"><input type="number" min={0} max={200} step={0.1} value={pctOf(d.debitSurcharge)} onChange={(e) => upd({ debitSurcharge: (Number(e.target.value) || 0) / 100 })} className={inputCls} /></Field>
      </div>
      <p className="mt-4 font-grotesk text-[13px] text-dim">
        Una prenda de {names[0]} + una de {names[1]}, las que ya están en esos combos. En la tienda es la sección “Armá tu combo”. Precio de lista: {money(cardPrices(d.total, d).credit)} con crédito y {money(cardPrices(d.total, d).debit)} con débito.
      </p>
      {blocked && <p className="mt-2 font-grotesk text-[13px] text-amber-400">Para que funcione tienen que estar prendidos el Sector 2x1 y los combos de {names[0]} y {names[1]}, los dos con “Precio fijo sin descuento”.</p>}
      {dirty && (
        <div className="mt-4 flex gap-3">
          <button onClick={() => exec(() => saveMix(d), 'Combo guardado')} disabled={pending} className={btn.primary}>Guardar combo</button>
          <button onClick={() => setD(mix)} className={btn.link}>Descartar</button>
        </div>
      )}
    </div>
  );
}
