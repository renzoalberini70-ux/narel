'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import { savePromoPhotos } from '@/app/panel/actions';
import { isImageFile, uploadImages } from '@/lib/admin/upload-client';
import { PROMO_PHOTOS_MAX, type PromoDef } from '@/lib/store-types';
import { useAction, useToast, useUnsavedWarning } from './client';
import { btn, cls } from './ui';

const FRAMES = [
  { label: 'Arriba', value: '50% 15%' },
  { label: 'Centro', value: '50% 50%' },
  { label: 'Abajo', value: '50% 85%' },
];

/** Panel → Secciones: portada y fotos de un combo del Sector 2x1 (dueño y superadmin). */
export function PromoPhotos({ promo }: { promo: PromoDef }) {
  const [saved, setSaved] = useState(() => ({
    photos: [promo.image, ...(promo.gallery ?? [])].filter(Boolean),
    position: promo.imagePosition ?? '50% 50%',
  }));
  const [d, setD] = useState(saved);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { pending, exec } = useAction();
  const toast = useToast();
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  // si cambia la portada, el encuadre viejo ya no sirve: vuelve al centro
  const setPhotos = (change: (p: string[]) => string[]) =>
    setD((x) => {
      const photos = change(x.photos);
      return { photos, position: photos[0] === x.photos[0] ? x.position : '50% 50%' };
    });

  const addPhotos = async (files: File[]) => {
    const room = PROMO_PHOTOS_MAX - d.photos.length;
    const picked = files.filter(isImageFile);
    if (!picked.length) return toast('Elegí fotos JPG, PNG o WEBP', true);
    if (room <= 0) return toast(`Entran hasta ${PROMO_PHOTOS_MAX} fotos: quitá alguna primero`, true);
    if (picked.length > room) toast(`Entran ${room} más: se suben las primeras`, true);
    setUploading(true);
    try {
      const urls = await uploadImages(picked.slice(0, room), 'combos');
      setPhotos((p) => [...p, ...urls].slice(0, PROMO_PHOTOS_MAX));
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setUploading(false);
    }
  };

  const move = (i: number, to: number) =>
    setPhotos((p) => {
      const next = [...p];
      next.splice(to, 0, ...next.splice(i, 1));
      return next;
    });

  const save = async () => {
    if (!d.photos.length) return toast('El combo necesita al menos una foto', true);
    const r = await exec(() => savePromoPhotos(promo.id, d.photos, d.position), 'Fotos del combo guardadas');
    if (r?.ok) setSaved(d);
  };

  return (
    <div className="rounded-lg border border-edge bg-surface p-5">
      <p className="font-display text-xl uppercase">
        {promo.qty} {promo.title}
        {!promo.visible && <span className="ml-2 font-grotesk text-[13px] normal-case text-dim">(combo oculto en la tienda)</span>}
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-[220px_1fr]">
        <div>
          <p className="mb-2 font-grotesk text-micro uppercase text-dim">Portada</p>
          <div className="aspect-square overflow-hidden rounded-md border border-edge bg-raised">
            {d.photos[0] && <img src={d.photos[0]} alt={`Portada de ${promo.title}`} style={{ objectPosition: d.position }} className="h-full w-full object-cover" />}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-grotesk text-[12px] text-dim">Encuadre:</span>
            {FRAMES.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={d.position === f.value}
                onClick={() => setD((x) => ({ ...x, position: f.value }))}
                className={cls('rounded border px-2 py-1 font-grotesk text-[12px]', d.position === f.value ? 'border-fg' : 'border-edge text-dim hover:text-fg')}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 font-grotesk text-micro uppercase text-dim">Fotos ({d.photos.length} de {PROMO_PHOTOS_MAX})</p>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!uploading) addPhotos(Array.from(e.dataTransfer.files));
            }}
            className="grid grid-cols-3 gap-3 md:grid-cols-4"
          >
            {d.photos.map((url, i) => (
              <div key={url}>
                <img src={url} alt={`Foto ${i + 1} de ${promo.title}`} className={cls('aspect-square w-full rounded-md bg-raised object-cover', i === 0 && 'ring-2 ring-fg')} />
                <div className="mt-1 flex justify-between font-mono text-[12px]">
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la izquierda">←</button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === d.photos.length - 1} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la derecha">→</button>
                  <button type="button" onClick={() => setPhotos((p) => p.filter((_, k) => k !== i))} className="px-1.5 text-red-400 hover:bg-red-500/10" aria-label="Quitar">×</button>
                </div>
                {i === 0 ? (
                  <p className="text-center font-grotesk text-[12px] text-dim">Portada</p>
                ) : (
                  <button type="button" onClick={() => move(i, 0)} className="w-full font-grotesk text-[12px] underline-offset-2 hover:underline">Usar de portada</button>
                )}
              </div>
            ))}
            {d.photos.length < PROMO_PHOTOS_MAX && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex aspect-square flex-col items-center justify-center rounded-md border border-dashed border-silver-700 bg-canvas p-2 text-center font-grotesk text-[12px] hover:border-fg"
              >
                {uploading ? 'Subiendo…' : 'Agregar fotos'}
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addPhotos(Array.from(e.target.files));
              e.target.value = '';
            }}
          />
        </div>
      </div>
      {dirty && (
        <div className="mt-4 flex gap-3">
          <button type="button" onClick={save} disabled={pending || uploading} className={btn.primary}>Guardar fotos</button>
          <button type="button" onClick={() => setD(saved)} disabled={uploading} className={btn.link}>Descartar</button>
        </div>
      )}
    </div>
  );
}
