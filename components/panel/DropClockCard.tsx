'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import { saveDropClock } from '@/app/panel/actions';
import { DropClock } from '@/components/drop/DropClock';
import { isImageFile, uploadImages } from '@/lib/admin/upload-client';
import { CLOCK_NOTE_MAX, CLOCK_PHOTOS_MAX, CLOCK_TITLE_MAX, fromLocalInput, newDropClock, toLocalInput, validateDropClock, type DropClockConfig } from '@/lib/drop-clock';
import { Toggle, useAction, useToast, useUnsavedWarning } from './client';
import { Field, SectionTitle, btn, cls, inputCls } from './ui';

const PRESETS = [
  { label: '24 horas', ms: 864e5 },
  { label: '3 días', ms: 3 * 864e5 },
  { label: '7 días', ms: 7 * 864e5 },
];

/** Panel → Destacados: el reloj "Drop en proceso", con vista previa en vivo. */
export function DropClockCard({ clock }: { clock?: DropClockConfig }) {
  const [saved, setSaved] = useState<DropClockConfig>(() => clock ?? newDropClock());
  const [d, setD] = useState(saved);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { pending, exec } = useAction();
  const toast = useToast();
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  const upd = (patch: Partial<DropClockConfig>) => setD((x) => ({ ...x, ...patch }));

  const addPhotos = async (files: File[]) => {
    const room = CLOCK_PHOTOS_MAX - d.photos.length;
    const picked = files.filter(isImageFile);
    if (!picked.length) return toast('Elegí fotos JPG, PNG o WEBP', true);
    if (picked.length > room) toast(`Entran ${room} más: se suben las primeras`, true);
    setUploading(true);
    try {
      const urls = await uploadImages(picked.slice(0, room), 'drop');
      setD((x) => ({ ...x, photos: [...x.photos, ...urls].slice(0, CLOCK_PHOTOS_MAX) }));
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setUploading(false);
    }
  };

  const move = (i: number, dir: -1 | 1) => {
    const photos = [...d.photos];
    [photos[i], photos[i + dir]] = [photos[i + dir], photos[i]];
    upd({ photos });
  };

  const save = async () => {
    if (uploading) return toast('Esperá a que terminen de subir las fotos', true);
    const error = validateDropClock(d);
    if (error) return toast(error, true);
    const r = await exec(() => saveDropClock(d), 'Reloj guardado');
    if (r?.ok) setSaved(d);
  };

  return (
    <div className="mb-12 max-w-4xl">
      <SectionTitle aside={<Toggle checked={d.enabled} onChange={(enabled) => upd({ enabled })} label="Mostrar el reloj del drop" />}>Reloj del drop</SectionTitle>
      <div className={cls('space-y-5 rounded-lg border border-edge bg-surface p-5', !d.enabled && 'opacity-60')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título">
            <input value={d.title} maxLength={CLOCK_TITLE_MAX} onChange={(e) => upd({ title: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Título cuando llega a cero">
            <input value={d.doneTitle} maxLength={CLOCK_TITLE_MAX} onChange={(e) => upd({ doneTitle: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Apertura del drop" hint="Hora argentina. El reloj cuenta hasta acá.">
            <input type="datetime-local" value={toLocalInput(d.endsAt)} onChange={(e) => upd({ endsAt: fromLocalInput(e.target.value) })} className={inputCls} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-grotesk text-[13px] text-dim">Abrir en:</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => upd({ endsAt: fromLocalInput(toLocalInput(Date.now() + p.ms)) })}
              className={btn.small}
            >
              {p.label}
            </button>
          ))}
        </div>
        <Field label="Bajada" hint="Opcional.">
          <textarea value={d.note} maxLength={CLOCK_NOTE_MAX} onChange={(e) => upd({ note: e.target.value })} rows={2} className={inputCls} />
        </Field>
        <div>
          <p className="mb-2 font-grotesk text-micro uppercase text-dim">Fotos del drop</p>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!uploading) addPhotos(Array.from(e.dataTransfer.files));
            }}
            className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6"
          >
            {d.photos.map((url, i) => (
              <div key={url}>
                <img src={url} alt={`Foto ${i + 1}`} className="aspect-[3/4] w-full rounded-md bg-raised object-cover" />
                <div className="mt-1 flex justify-between font-mono text-[12px]">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la izquierda">←</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === d.photos.length - 1} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la derecha">→</button>
                  <button type="button" onClick={() => upd({ photos: d.photos.filter((_, k) => k !== i) })} className="px-1.5 text-red-400 hover:bg-red-500/10" aria-label="Quitar">×</button>
                </div>
              </div>
            ))}
            {d.photos.length < CLOCK_PHOTOS_MAX && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-silver-700 bg-canvas p-2 text-center font-grotesk text-[12px] hover:border-fg"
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
          <p className="mt-2 font-grotesk text-[12px] text-dim">Aparecen detrás del cierre cuando el cliente scrollea. Hasta {CLOCK_PHOTOS_MAX}, mejor verticales. Sin fotos, el cierre no se muestra.</p>
        </div>
        <div>
          <p className="mb-2 font-grotesk text-micro uppercase text-dim">Vista previa</p>
          <div className="overflow-hidden rounded-md border border-edge">
            <DropClock config={d} preview />
          </div>
        </div>
        {dirty && (
          <div className="flex gap-3">
            <button type="button" onClick={save} disabled={pending || uploading} className={btn.primary}>Guardar reloj</button>
            <button type="button" onClick={() => setD(saved)} className={btn.link}>Descartar</button>
          </div>
        )}
      </div>
    </div>
  );
}
