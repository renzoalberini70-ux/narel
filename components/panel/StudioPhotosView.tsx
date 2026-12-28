'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { isImageFile, uploadImages } from '@/lib/admin/upload-client';
import { STUDIO_INFO, STUDIO_SECTIONS, isStudioSection, type PhotoSection, type StudioPhoto, type StudioSection } from '@/lib/studio';
import { addStudioPhotos, deleteStudioPhoto, reorderStudioPhotos, saveStudioPhotoAlt } from '@/app/panel/actions';
import { useAction, useToast } from './client';
import { Empty, cls, inputCls, tabCls } from './ui';

type Props = {
  section: PhotoSection;
  photos: StudioPhoto[];
  /** Solo en el book del local: cuántas fotos tiene cada sector (pestañas). */
  counts?: Record<StudioSection, number>;
};

/** Cuántas fotos del book se ven en la página de inicio. */
const HOME_COUNT = 4;

export function StudioPhotosView({ section, photos, counts }: Props) {
  const toast = useToast();
  const { pending, exec } = useAction();
  const [list, setList] = useState(photos);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // cuando el servidor devuelve la lista nueva (después de subir / borrar), se toma esa
  useEffect(() => setList(photos), [photos]);

  const busy = pending || progress !== null;
  const studio = isStudioSection(section) ? section : null;
  const what = studio ? STUDIO_INFO[studio].panelLabel.toLowerCase() : 'del lookbook';

  const upload = async (files: File[]) => {
    const imgs = files.filter((f) => isImageFile(f) && !f.name.startsWith('.'));
    if (imgs.length === 0) return toast('No encontré fotos (JPG, PNG o WEBP)', true);
    try {
      setProgress(`0/${imgs.length}`);
      const urls = await uploadImages(imgs, section === 'lookbook' ? 'lookbook' : `studio-${section}`, (d, t) => setProgress(`${d}/${t}`));
      setProgress(null);
      await exec(() => addStudioPhotos(section, urls), `${urls.length} foto${urls.length === 1 ? '' : 's'} agregada${urls.length === 1 ? '' : 's'}`);
    } catch (e) {
      setProgress(null);
      toast((e as Error).message, true);
    }
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
    exec(() => reorderStudioPhotos(section, next.map((p) => p.id)));
  };

  const toFront = (i: number) => {
    if (i === 0) return;
    const next = [list[i], ...list.filter((_, k) => k !== i)];
    setList(next);
    exec(() => reorderStudioPhotos(section, next.map((p) => p.id)), 'Foto movida al principio');
  };

  return (
    <div className="max-w-6xl">
      {/* sectores (solo en el book del local) */}
      {studio && counts && (
        <div className="mb-6 flex flex-wrap gap-2">
          {STUDIO_SECTIONS.map((s) => (
            <Link key={s} href={`/panel/estudio?s=${s}`} className={tabCls(s === section)}>
              {STUDIO_INFO[s].panelLabel} · {counts[s]}
            </Link>
          ))}
        </div>
      )}

      {/* subir */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!busy) upload(Array.from(e.dataTransfer.files));
        }}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !busy && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-disabled={busy}
        className={cls(
          'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-12 text-center',
          over ? 'border-fg bg-surface' : 'border-fg/25 bg-surface/60 hover:bg-raised',
          busy && 'cursor-wait opacity-60',
        )}
      >
        <span className="text-2xl">⇪</span>
        <p className="mt-3 font-grotesk text-[16px] font-semibold">
          {progress ? `Subiendo ${progress}…` : `Arrastrá fotos ${studio ? 'de ' : ''}${what} acá`}
        </p>
        <p className="mt-1 font-grotesk text-[13px] text-dim">o tocá para elegirlas · se agregan al final y se achican solas</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) upload(Array.from(e.target.files));
          e.target.value = '';
        }}
      />

      {/* fotos */}
      <div className="mt-8">
        {list.length === 0 ? (
          <Empty title="Todavía no hay fotos">
            {studio ? 'Subí las primeras: aparecen en el inicio y en la página del book.' : 'Subí las primeras. Sin fotos, el lookbook no se muestra en la tienda.'}
          </Empty>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((p, i) => (
              <li key={p.id} className="overflow-hidden rounded-lg border border-edge bg-surface">
                <div className="relative aspect-[3/4] bg-canvas">
                  <img src={p.url} alt={p.alt} className="h-full w-full object-cover" loading="lazy" />
                  <span className="absolute left-2 top-2 rounded-pill bg-void/80 px-2 py-0.5 font-mono text-[11px] text-fg">{i + 1}</span>
                  {studio && i < HOME_COUNT && <span className="absolute right-2 top-2 rounded-pill bg-chrome px-2 py-0.5 font-grotesk text-[10px] font-bold uppercase text-void">Inicio</span>}
                </div>
                <div className="space-y-2 p-3">
                  <input
                    defaultValue={p.alt}
                    placeholder={studio ? 'Descripción (opcional)' : 'Nombre sobre la foto (opcional)'}
                    maxLength={200}
                    onBlur={(e) => e.target.value !== p.alt && exec(() => saveStudioPhotoAlt(p.id, e.target.value), studio ? 'Descripción guardada' : 'Nombre guardado')}
                    className={cls(inputCls, 'px-3 py-2 text-[13px]')}
                  />
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex gap-1">
                      <IconBtn label="Mover antes" onClick={() => move(i, -1)} disabled={busy || i === 0}>←</IconBtn>
                      <IconBtn label="Mover después" onClick={() => move(i, 1)} disabled={busy || i === list.length - 1}>→</IconBtn>
                      <IconBtn label="Poner primera" onClick={() => toFront(i)} disabled={busy || i === 0}>⇤</IconBtn>
                    </div>
                    <button
                      onClick={() => confirm(studio ? '¿Borrar esta foto del book?' : '¿Borrar esta foto del lookbook?') && exec(() => deleteStudioPhoto(p.id), 'Foto borrada')}
                      disabled={busy}
                      className="font-grotesk text-micro uppercase text-red-400 hover:underline disabled:opacity-40"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 items-center justify-center rounded-md border border-edge font-mono text-[13px] text-silver-300 hover:border-silver-400 hover:text-fg disabled:opacity-25"
    >
      {children}
    </button>
  );
}
