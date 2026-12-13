'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRef, useState } from 'react';
import { HOME_DEFAULTS, type DbProduct, type HomeConfig, type HomeContent } from '@/lib/store-types';
import { saveHighlights } from '@/app/panel/actions';
import { isImageFile, uploadImages } from '@/lib/admin/upload-client';
import { Toggle, useAction, useToast, useUnsavedWarning } from './client';
import { Field, SectionTitle, btn, cls, inputCls } from './ui';
import { money } from './format';

type Props = { home: HomeConfig; products: DbProduct[] };

type Draft = {
  videoDrop: boolean;
  videoDropId: string;
  featuredSet: boolean;
  featuredSetId: string;
  content: HomeContent;
};

const label = (p: DbProduct) => `${p.name}${p.variant ? ` — ${p.variant}` : ''}${p.visible ? '' : ' (oculto)'}`;

/** Panel → Destacados: el drop en video y el conjunto de la semana de la home. */
export function HighlightsView({ home, products }: Props) {
  const initial: Draft = {
    videoDrop: home.videoDrop,
    videoDropId: home.videoDropId,
    featuredSet: home.featuredSet,
    featuredSetId: home.featuredSetId,
    content: { drop: { ...home.content.drop }, set: { ...home.content.set } },
  };
  const [d, setD] = useState<Draft>(initial);
  const [saved, setSaved] = useState(initial);
  const [uploading, setUploading] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const { pending, exec } = useAction();
  const toast = useToast();
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  const drop = products.find((p) => p.id === d.videoDropId);
  const set = products.find((p) => p.id === d.featuredSetId);
  // drop: productos con video · conjunto: productos que arman un conjunto (o el que ya está elegido)
  const dropOptions = products.filter((p) => p.videos?.length || p.id === d.videoDropId);
  const setOptions = products.filter((p) => p.includes?.length || p.id === d.featuredSetId);

  const updDrop = (patch: HomeContent['drop']) => setD({ ...d, content: { ...d.content, drop: { ...d.content.drop, ...patch } } });
  const updSet = (patch: HomeContent['set']) => setD({ ...d, content: { ...d.content, set: { ...d.content.set, ...patch } } });

  const uploadPhoto = async (files: File[]) => {
    const f = files.find(isImageFile);
    if (!f) return toast('Elegí una foto (JPG, PNG o WEBP)', true);
    setUploading('Subiendo…');
    try {
      const [url] = await uploadImages([f], 'conjunto-destacado');
      updSet({ image: url });
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setUploading('');
    }
  };

  const save = async () => {
    if (uploading) return toast('Esperá a que termine de subir la foto', true);
    const r = await exec(() => saveHighlights(d), 'Destacados guardados');
    if (r?.ok) setSaved(d);
  };

  const setImage = d.content.set.image || set?.images[0] || '';

  return (
    <div className="max-w-4xl pb-24">
      {/* ── drop en video ── */}
      <SectionTitle aside={<Toggle checked={d.videoDrop} onChange={(v) => setD({ ...d, videoDrop: v })} label="Mostrar el drop en video" />}>
        Drop destacado · en video
      </SectionTitle>
      <div className={cls('space-y-4 rounded-lg border border-edge bg-surface p-5', !d.videoDrop && 'opacity-60')}>
        <Field label="Producto" hint="Solo aparecen los productos que tienen video cargado en su ficha.">
          <select value={d.videoDropId} onChange={(e) => setD({ ...d, videoDropId: e.target.value })} className={inputCls}>
            <option value="">— Ninguno (la sección no se muestra) —</option>
            {dropOptions.map((p) => (
              <option key={p.id} value={p.id}>{label(p)}</option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Etiqueta chica"><input value={d.content.drop.kicker ?? ''} onChange={(e) => updDrop({ kicker: e.target.value })} placeholder={HOME_DEFAULTS.drop.kicker} className={inputCls} /></Field>
          <Field label="Frase arriba del nombre"><input value={d.content.drop.eyebrow ?? ''} onChange={(e) => updDrop({ eyebrow: e.target.value })} placeholder={HOME_DEFAULTS.drop.eyebrow} className={inputCls} /></Field>
        </div>
        <Field label="Nombre grande" hint="Vacío = el nombre del producto.">
          <input value={d.content.drop.title ?? ''} onChange={(e) => updDrop({ title: e.target.value })} placeholder={drop?.name ?? ''} className={inputCls} />
        </Field>
        <Field label="Descripción" hint="Vacío = la descripción del producto.">
          <textarea value={d.content.drop.description ?? ''} onChange={(e) => updDrop({ description: e.target.value })} rows={3} placeholder={drop?.description ?? ''} className={inputCls} />
        </Field>
        {drop && (
          <p className="font-grotesk text-[13px] text-dim">
            Precio {money(drop.price)} · {drop.videos?.length ?? 0} video{drop.videos?.length === 1 ? '' : 's'}. Los videos, el precio y los talles se cambian en{' '}
            <Link href={`/panel/productos/${drop.id}`} className="text-fg underline underline-offset-2">la ficha del producto →</Link>
          </p>
        )}
      </div>

      {/* ── conjunto de la semana ── */}
      <SectionTitle aside={<Toggle checked={d.featuredSet} onChange={(v) => setD({ ...d, featuredSet: v })} label="Mostrar el conjunto destacado" />}>
        Conjunto destacado de la semana
      </SectionTitle>
      <div className={cls('grid gap-5 rounded-lg border border-edge bg-surface p-5 sm:grid-cols-[200px_1fr]', !d.featuredSet && 'opacity-60')}>
        <div>
          <div className="relative aspect-[3/4] overflow-hidden rounded-md border border-edge bg-canvas">
            {setImage ? <img src={setImage} alt="" className="h-full w-full object-cover" /> : <span className="absolute inset-0 grid place-items-center font-grotesk text-[12px] text-dim">Sin foto</span>}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { if (e.target.files) uploadPhoto(Array.from(e.target.files)); e.target.value = ''; }} />
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            <button onClick={() => fileRef.current?.click()} disabled={!!uploading} className={btn.small}>{uploading || 'Cambiar foto'}</button>
            {d.content.set.image && <button onClick={() => updSet({ image: '' })} className={btn.link}>Usar la del producto</button>}
          </div>
        </div>
        <div className="space-y-4">
          <Field label="Conjunto" hint="Solo aparecen los productos armados como conjunto (con prendas incluidas).">
            <select value={d.featuredSetId} onChange={(e) => setD({ ...d, featuredSetId: e.target.value })} className={inputCls}>
              <option value="">— Ninguno (la sección no se muestra) —</option>
              {setOptions.map((p) => (
                <option key={p.id} value={p.id}>{label(p)}</option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Etiqueta chica"><input value={d.content.set.kicker ?? ''} onChange={(e) => updSet({ kicker: e.target.value })} placeholder={HOME_DEFAULTS.set.kicker} className={inputCls} /></Field>
            <Field label="Texto del botón"><input value={d.content.set.cta ?? ''} onChange={(e) => updSet({ cta: e.target.value })} placeholder={HOME_DEFAULTS.set.cta} className={inputCls} /></Field>
          </div>
          <Field label="Nombre grande" hint="Vacío = el nombre del conjunto.">
            <input value={d.content.set.title ?? ''} onChange={(e) => updSet({ title: e.target.value })} placeholder={set?.name.replace(/^conjunto\s+/i, '') ?? ''} className={inputCls} />
          </Field>
          <Field label="Descripción" hint="Vacío = la descripción del conjunto.">
            <textarea value={d.content.set.description ?? ''} onChange={(e) => updSet({ description: e.target.value })} rows={3} placeholder={set?.description ?? ''} className={inputCls} />
          </Field>
          {set && (
            <p className="font-grotesk text-[13px] text-dim">
              Precio del conjunto {money(set.price)} · {set.includes?.length ?? 0} prendas. El precio y las prendas que incluye se cambian en{' '}
              <Link href={`/panel/productos/${set.id}`} className="text-fg underline underline-offset-2">la ficha del conjunto →</Link>
            </p>
          )}
        </div>
      </div>

      {dirty && (
        <div className="sticky bottom-4 mt-6 flex gap-3 rounded-lg border border-edge bg-raised p-3 shadow-lg">
          <button onClick={save} disabled={pending || !!uploading} className={btn.primary}>Guardar cambios</button>
          <button onClick={() => setD(saved)} className={btn.link}>Descartar</button>
        </div>
      )}
    </div>
  );
}
