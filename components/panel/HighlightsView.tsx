'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { HOME_DEFAULTS, HOME_MEDIA_MAX, dropKicker, type DbProduct, type HomeConfig, type HomeContent, type HomeMedia } from '@/lib/store-types';
import { saveHighlights } from '@/app/panel/actions';
import { isImageFile, uploadImages } from '@/lib/admin/upload-client';
import { createClient } from '@/lib/supabase/client';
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

const VIDEO_MAX_MB = 50;
const isVideoFile = (f: File) => f.type === 'video/mp4' || /\.mp4$/i.test(f.name);
const setTitle = (p: DbProduct) => p.name.replace(/^conjunto\s+/i, '');

/** Sube un video directo al Storage (los videos pesan mucho para pasar por el servidor). */
async function uploadVideo(file: File): Promise<string> {
  if (file.size > VIDEO_MAX_MB * 1024 * 1024) throw new Error(`El video pesa más de ${VIDEO_MAX_MB} MB`);
  const sb = createClient();
  const path = `destacados/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.mp4`;
  const { error } = await sb.storage.from('products').upload(path, file, { contentType: 'video/mp4', cacheControl: '31536000' });
  if (error) throw new Error(`No se pudo subir el video: ${error.message}`);
  return sb.storage.from('products').getPublicUrl(path).data.publicUrl;
}

/** Panel → Destacados: el drop en video y el conjunto de la semana de la home. */
export function HighlightsView({ home, products }: Props) {
  const initial: Draft = {
    videoDrop: home.videoDrop,
    videoDropId: home.videoDropId,
    featuredSet: home.featuredSet,
    featuredSetId: home.featuredSetId,
    content: { drop: { ...home.content.drop, media: home.content.drop.media ?? [] }, set: { ...home.content.set } },
  };
  const [d, setD] = useState<Draft>(initial);
  const [saved, setSaved] = useState(initial);
  const [uploading, setUploading] = useState('');
  const photoRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLInputElement>(null);
  const { pending, exec } = useAction();
  const toast = useToast();
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  const drop = products.find((p) => p.id === d.videoDropId);
  const set = products.find((p) => p.id === d.featuredSetId);
  const media = d.content.drop.media ?? [];

  const updDrop = (patch: HomeContent['drop']) => setD((x) => ({ ...x, content: { ...x.content, drop: { ...x.content.drop, ...patch } } }));
  const updSet = (patch: HomeContent['set']) => setD((x) => ({ ...x, content: { ...x.content, set: { ...x.content.set, ...patch } } }));
  const setMedia = (m: HomeMedia[]) => updDrop({ media: m });

  // elegir del catálogo completa los datos con los de la prenda
  const pickDrop = (p: DbProduct) => {
    const fromProduct: HomeMedia[] = (p.videos ?? []).map((url) => ({ type: 'video' as const, url }));
    if (!fromProduct.length && p.images[0]) fromProduct.push({ type: 'image', url: p.images[0] });
    setD((x) => ({
      ...x,
      videoDropId: p.id,
      content: { ...x.content, drop: { ...x.content.drop, title: p.name, description: p.description, media: fromProduct.slice(0, HOME_MEDIA_MAX) } },
    }));
  };
  const pickSet = (p: DbProduct) =>
    setD((x) => ({ ...x, featuredSetId: p.id, content: { ...x.content, set: { ...x.content.set, title: setTitle(p), description: p.description, image: '' } } }));

  const run = async (label: string, fn: () => Promise<void>) => {
    setUploading(label);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setUploading('');
    }
  };

  const addMedia = (files: File[]) => {
    const room = HOME_MEDIA_MAX - media.length;
    if (room <= 0) return toast(`Máximo ${HOME_MEDIA_MAX}: borrá una para agregar otra`, true);
    const picked = files.filter((f) => isImageFile(f) || isVideoFile(f));
    if (!picked.length) return toast('Elegí fotos (JPG, PNG, WEBP) o videos MP4', true);
    if (picked.length > room) toast(`Solo entran ${room} más: se suben las primeras`, true);
    run('Subiendo…', async () => {
      const added: HomeMedia[] = [];
      for (const f of picked.slice(0, room)) {
        if (isVideoFile(f)) added.push({ type: 'video', url: await uploadVideo(f) });
        else added.push({ type: 'image', url: (await uploadImages([f], 'destacado-drop'))[0] });
      }
      setD((x) => ({ ...x, content: { ...x.content, drop: { ...x.content.drop, media: [...(x.content.drop.media ?? []), ...added].slice(0, HOME_MEDIA_MAX) } } }));
    });
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= media.length) return;
    const m = [...media];
    [m[i], m[j]] = [m[j], m[i]];
    setMedia(m);
  };

  const uploadSetPhoto = (files: File[]) => {
    const f = files.find(isImageFile);
    if (!f) return toast('Elegí una foto (JPG, PNG o WEBP)', true);
    run('Subiendo…', async () => updSet({ image: (await uploadImages([f], 'conjunto-destacado'))[0] }));
  };

  const save = async () => {
    if (uploading) return toast('Esperá a que termine de subir', true);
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
      <div className={cls('space-y-5 rounded-lg border border-edge bg-surface p-5', !d.videoDrop && 'opacity-60')}>
        <Field label="Prenda del catálogo" hint="Al elegirla se completan el nombre, la descripción y los videos. Después podés cambiar lo que quieras.">
          <ProductPicker products={products} value={drop} onPick={pickDrop} onClear={() => setD({ ...d, videoDropId: '' })} prefer={(p) => !!p.videos?.length} preferLabel="Con video" />
        </Field>

        {/* foto o video */}
        <div>
          <p className="mb-2 font-grotesk text-micro uppercase tracking-[0.14em] text-dim">
            Foto o video <span className="normal-case tracking-normal">· máximo {HOME_MEDIA_MAX} · el primero es el principal</span>
          </p>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addMedia(Array.from(e.dataTransfer.files));
            }}
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {media.map((m, i) => (
              <div key={m.url} className="relative">
                <div className={cls('aspect-[3/4] overflow-hidden rounded-md bg-raised', i === 0 && 'outline outline-2 outline-fg')}>
                  {m.type === 'video' ? (
                    <video src={m.url} muted loop playsInline autoPlay className="h-full w-full object-cover" />
                  ) : (
                    <img src={m.url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <span className="absolute right-1 top-1 bg-canvas/80 px-1.5 py-0.5 font-mono text-[9px] uppercase text-fg">{m.type === 'video' ? 'Video' : 'Foto'}</span>
                {i === 0 && <span className="absolute left-1 top-1 bg-fg px-1.5 py-0.5 font-mono text-[9px] uppercase text-canvas">Principal</span>}
                <div className="mt-1 flex items-center justify-between font-mono text-[12px]">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la izquierda">←</button>
                  {i !== 0 && (
                    <button type="button" onClick={() => setMedia([m, ...media.filter((_, k) => k !== i)])} className="text-[10px] uppercase text-dim hover:text-fg">
                      Principal
                    </button>
                  )}
                  <button type="button" onClick={() => move(i, 1)} disabled={i === media.length - 1} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la derecha">→</button>
                  <button type="button" onClick={() => setMedia(media.filter((_, k) => k !== i))} className="px-1.5 text-red-400 hover:bg-red-500/10" aria-label="Borrar">×</button>
                </div>
              </div>
            ))}
            {media.length < HOME_MEDIA_MAX && (
              <button
                type="button"
                onClick={() => mediaRef.current?.click()}
                disabled={!!uploading}
                className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-silver-700 bg-canvas p-2 text-center hover:border-fg"
              >
                <span className="text-2xl">⇪</span>
                <span className="font-grotesk text-[12px] font-semibold">{uploading || 'Agregar foto o video'}</span>
                {!uploading && <span className="font-grotesk text-[11px] text-dim">JPG, PNG o MP4 (hasta {VIDEO_MAX_MB} MB) · o arrastralo acá</span>}
              </button>
            )}
          </div>
          <input
            ref={mediaRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,video/mp4"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addMedia(Array.from(e.target.files));
              e.target.value = '';
            }}
          />
          {!media.length && <p className="mt-2 font-grotesk text-[12px] text-dim">Sin fotos ni videos propios se usan los videos de la prenda{drop?.videos?.length ? '' : ' (esta prenda no tiene: la sección no se va a ver)'}.</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Etiqueta chica"><input value={d.content.drop.kicker ?? ''} onChange={(e) => updDrop({ kicker: e.target.value })} placeholder={dropKicker(media.length ? media.map((m) => m.type) : (drop?.videos ?? []).map(() => 'video' as const))} className={inputCls} /></Field>
          <Field label="Frase arriba del nombre"><input value={d.content.drop.eyebrow ?? ''} onChange={(e) => updDrop({ eyebrow: e.target.value })} placeholder={HOME_DEFAULTS.drop.eyebrow} className={inputCls} /></Field>
        </div>
        <Field label="Nombre grande" hint="Vacío = el nombre de la prenda.">
          <input value={d.content.drop.title ?? ''} onChange={(e) => updDrop({ title: e.target.value })} placeholder={drop?.name ?? ''} className={inputCls} />
        </Field>
        <Field label="Descripción" hint="Vacío = la descripción de la prenda.">
          <textarea value={d.content.drop.description ?? ''} onChange={(e) => updDrop({ description: e.target.value })} rows={3} placeholder={drop?.description ?? ''} className={inputCls} />
        </Field>
        {drop && (
          <p className="font-grotesk text-[13px] text-dim">
            Precio {money(drop.price)}. El precio y los talles se cambian en{' '}
            <Link href={`/panel/productos/${drop.id}`} className="text-fg underline underline-offset-2">la ficha de la prenda →</Link>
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
          <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { if (e.target.files) uploadSetPhoto(Array.from(e.target.files)); e.target.value = ''; }} />
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            <button onClick={() => photoRef.current?.click()} disabled={!!uploading} className={btn.small}>{uploading || 'Cambiar foto'}</button>
            {d.content.set.image && <button onClick={() => updSet({ image: '' })} className={btn.link}>Usar la de la prenda</button>}
          </div>
        </div>
        <div className="space-y-4">
          <Field label="Prenda o conjunto del catálogo" hint="Al elegirlo se completan el nombre, la descripción y la foto.">
            <ProductPicker products={products} value={set} onPick={pickSet} onClear={() => setD({ ...d, featuredSetId: '' })} prefer={(p) => !!p.includes?.length} preferLabel="Conjunto" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Etiqueta chica"><input value={d.content.set.kicker ?? ''} onChange={(e) => updSet({ kicker: e.target.value })} placeholder={HOME_DEFAULTS.set.kicker} className={inputCls} /></Field>
            <Field label="Texto del botón"><input value={d.content.set.cta ?? ''} onChange={(e) => updSet({ cta: e.target.value })} placeholder={HOME_DEFAULTS.set.cta} className={inputCls} /></Field>
          </div>
          <Field label="Nombre grande" hint="Vacío = el nombre del conjunto.">
            <input value={d.content.set.title ?? ''} onChange={(e) => updSet({ title: e.target.value })} placeholder={set ? setTitle(set) : ''} className={inputCls} />
          </Field>
          <Field label="Descripción" hint="Vacío = la descripción del conjunto.">
            <textarea value={d.content.set.description ?? ''} onChange={(e) => updSet({ description: e.target.value })} rows={3} placeholder={set?.description ?? ''} className={inputCls} />
          </Field>
          {set && (
            <p className="font-grotesk text-[13px] text-dim">
              Precio {money(set.price)}{set.includes?.length ? ` · ${set.includes.length} prendas` : ''}. El precio{set.includes?.length ? ' y las prendas que incluye' : ''} se cambian en{' '}
              <Link href={`/panel/productos/${set.id}`} className="text-fg underline underline-offset-2">la ficha →</Link>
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

/** Prenda elegida + buscador del catálogo con fotos. */
function ProductPicker({
  products,
  value,
  onPick,
  onClear,
  prefer,
  preferLabel,
}: {
  products: DbProduct[];
  value?: DbProduct;
  onPick: (p: DbProduct) => void;
  onClear: () => void;
  /** Las que cumplen esto van primero y llevan una etiqueta. */
  prefer: (p: DbProduct) => boolean;
  preferLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return products
      .filter((p) => words.every((w) => `${p.name} ${p.variant}`.toLowerCase().includes(w)))
      .sort((a, b) => Number(prefer(b)) - Number(prefer(a)) || Number(b.visible) - Number(a.visible));
  }, [products, q, prefer]);

  return (
    <div>
      <div className="flex items-center gap-3 rounded-md border border-edge bg-canvas p-2">
        {value ? (
          <>
            <span className="h-14 w-11 shrink-0 overflow-hidden rounded bg-raised">{value.images[0] && <img src={value.images[0]} alt="" className="h-full w-full object-cover" />}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-grotesk text-[15px] font-semibold">{value.name}</span>
              <span className="block truncate font-grotesk text-[12px] text-dim">{value.variant} · {money(value.price)}{value.visible ? '' : ' · oculta en la tienda'}</span>
            </span>
          </>
        ) : (
          <span className="flex-1 px-2 font-grotesk text-[14px] text-dim">Ninguna (la sección no se muestra)</span>
        )}
        <button type="button" onClick={() => setOpen(!open)} className={btn.small}>{open ? 'Cerrar' : value ? 'Cambiar' : 'Elegir del catálogo'}</button>
        {value && <button type="button" onClick={onClear} className="px-1.5 font-mono text-[13px] text-red-400 hover:bg-red-500/10" aria-label="Quitar">×</button>}
      </div>

      {open && (
        <div className="mt-2 rounded-md border border-edge bg-canvas p-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar prenda…" className={inputCls} autoFocus />
          <ul className="mt-3 grid max-h-[420px] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4">
            {list.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(p);
                    setOpen(false);
                    setQ('');
                  }}
                  className={cls('w-full rounded-md border p-1.5 text-left hover:border-fg', p.id === value?.id ? 'border-fg' : 'border-edge')}
                >
                  <span className="relative block aspect-[4/5] overflow-hidden rounded bg-raised">
                    {p.images[0] && <img src={p.images[0]} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    {prefer(p) && <span className="absolute left-1 top-1 bg-fg px-1.5 py-0.5 font-mono text-[9px] uppercase text-canvas">{preferLabel}</span>}
                    {!p.visible && <span className="absolute bottom-1 left-1 bg-canvas/80 px-1.5 py-0.5 font-mono text-[9px] uppercase text-fg">Oculta</span>}
                  </span>
                  <span className="mt-1.5 block truncate font-grotesk text-[13px] font-semibold">{p.name}</span>
                  <span className="block truncate font-grotesk text-[11px] text-dim">{money(p.price)}</span>
                </button>
              </li>
            ))}
            {!list.length && <li className="col-span-full py-6 text-center font-grotesk text-[13px] text-dim">No hay prendas con ese nombre.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
