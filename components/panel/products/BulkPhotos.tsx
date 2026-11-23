'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react';
import { findProduct } from '@/lib/admin/importer';
import { isImageFile, uploadImages } from '@/lib/admin/upload-client';
import { fullName } from '@/lib/store-types';
import { setProductImages } from '@/app/panel/actions';
import { useAction, useToast } from '../client';
import { Pill, btn, cls } from '../ui';

type P = { id: string; name: string; variant: string; images: string[] };
type Group = {
  folder: string;
  files: File[];
  previews: string[];
  productId: string;
  auto: boolean;
  state: 'idle' | 'uploading' | 'done' | 'error';
  message?: string;
};

type Entry = { file: File; path: string };

// ── leer carpetas arrastradas ──
function readAll(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => {
    const out: FileSystemEntry[] = [];
    const next = () =>
      reader.readEntries((batch) => {
        if (batch.length === 0) resolve(out);
        else {
          out.push(...batch);
          next();
        }
      }, reject);
    next();
  });
}

async function walk(entry: FileSystemEntry, prefix: string, out: Entry[]) {
  if (entry.isFile) {
    const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
    out.push({ file, path: `${prefix}${entry.name}` });
  } else if (entry.isDirectory) {
    const children = await readAll((entry as FileSystemDirectoryEntry).createReader());
    for (const c of children) await walk(c, `${prefix}${entry.name}/`, out);
  }
}

function groupEntries(entries: Entry[]): Map<string, File[]> {
  const map = new Map<string, File[]>();
  for (const { file, path } of entries) {
    if (!isImageFile(file) || file.name.startsWith('.')) continue;
    const parts = path.split('/').filter(Boolean);
    const folder = parts.length >= 2 ? parts[parts.length - 2] : 'Sueltas';
    if (!map.has(folder)) map.set(folder, []);
    map.get(folder)!.push(file);
  }
  for (const files of Array.from(map.values())) files.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
  return map;
}

export function BulkPhotos({ products }: { products: P[] }) {
  const toast = useToast();
  const { exec } = useAction();
  const [groups, setGroups] = useState<Group[]>([]);
  const [mode, setMode] = useState<'replace' | 'append'>('replace');
  const [over, setOver] = useState(false);
  const [running, setRunning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // vistas previas: se liberan al cargar otra carpeta o al salir
  const previewsRef = useRef<string[]>([]);
  const freePreviews = () => {
    previewsRef.current.forEach((u) => URL.revokeObjectURL(u));
    previewsRef.current = [];
  };
  useEffect(() => freePreviews, []);

  const load = (entries: Entry[]) => {
    const map = groupEntries(entries);
    if (map.size === 0) return toast('No encontré fotos (JPG, PNG o WEBP) en esa carpeta', true);
    freePreviews();
    const list: Group[] = Array.from(map.entries()).map(([folder, files]) => {
      const m = findProduct(products.map((p) => ({ ...p, sizeGroups: [], stock: {}, price: 0 })), folder, '');
      const productId = m && m !== 'ambiguous' ? m.id : '';
      return { folder, files, previews: files.slice(0, 4).map((f) => URL.createObjectURL(f)), productId, auto: !!productId, state: 'idle' };
    });
    previewsRef.current = list.flatMap((g) => g.previews);
    list.sort((a, b) => Number(!!a.productId) - Number(!!b.productId) || a.folder.localeCompare(b.folder));
    setGroups(list);
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setOver(false);
    const items = Array.from(e.dataTransfer.items);
    const entries: Entry[] = [];
    for (const it of items) {
      const entry = it.webkitGetAsEntry?.();
      if (entry) await walk(entry, '', entries);
    }
    if (entries.length === 0) Array.from(e.dataTransfer.files).forEach((file) => entries.push({ file, path: file.name }));
    load(entries);
  };

  const onPick = (files: FileList) => load(Array.from(files).map((file) => ({ file, path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name })));

  const patch = (folder: string, p: Partial<Group>) => setGroups((gs) => gs.map((g) => (g.folder === folder ? { ...g, ...p } : g)));

  const ready = groups.filter((g) => g.productId && g.state !== 'done');
  const totalPhotos = ready.reduce((a, g) => a + g.files.length, 0);

  const uploadAll = async () => {
    setRunning(true);
    let ok = 0;
    for (const g of ready) {
      const p = products.find((x) => x.id === g.productId)!;
      try {
        patch(g.folder, { state: 'uploading', message: `0/${g.files.length}` });
        const urls = await uploadImages(g.files, fullName(p), (d, t) => patch(g.folder, { message: `${d}/${t}` }));
        const r = await setProductImages(p.id, urls, mode);
        if (!r.ok) throw new Error(r.error);
        patch(g.folder, { state: 'done', message: `${urls.length} fotos` });
        ok++;
      } catch (e) {
        patch(g.folder, { state: 'error', message: (e as Error).message });
      }
    }
    setRunning(false);
    await exec(async () => ({ ok: true as const }), `Fotos cargadas en ${ok} producto${ok === 1 ? '' : 's'}`);
  };

  return (
    <div className="max-w-6xl">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        className={cls('flex cursor-pointer flex-col items-center justify-center border-2 border-dashed px-6 py-16 text-center', over ? 'border-fg bg-surface' : 'border-fg/25 bg-surface/60 hover:bg-raised')}
      >
        <span className="text-2xl">⇪</span>
        <p className="mt-3 font-grotesk text-[16px] font-semibold">Arrastrá la carpeta de fotos acá</p>
        <p className="mt-1 font-grotesk text-[13px] text-dim">o tocá para elegirla · si tenés un ZIP, primero “Extraer todo”</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        // @ts-expect-error atributo no estándar para elegir carpetas
        webkitdirectory=""
        onChange={(e) => e.target.files && onPick(e.target.files)}
      />

      {groups.length > 0 && (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <p className="font-grotesk text-[15px]">
              <strong>{groups.length}</strong> carpetas · <strong>{groups.filter((g) => g.productId).length}</strong> reconocidas
            </p>
            <div className="flex gap-1 rounded-lg border border-edge bg-surface p-1">
              {(['replace', 'append'] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)} className={cls('px-3 py-1.5 font-grotesk text-micro uppercase', mode === m ? 'bg-fg text-canvas' : 'hover:bg-canvas')}>
                  {m === 'replace' ? 'Reemplazar fotos' : 'Agregar al final'}
                </button>
              ))}
            </div>
            <button onClick={() => { freePreviews(); setGroups([]); }} disabled={running} className={btn.link}>Empezar de nuevo</button>
          </div>

          <ul className="mt-4 divide-y divide-edge rounded-lg border border-edge bg-surface">
            {groups.map((g) => {
              const p = products.find((x) => x.id === g.productId);
              return (
                <li key={g.folder} className={cls('flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center', !g.productId && 'bg-amber-400/5')}>
                  <div className="flex shrink-0 gap-1">
                    {g.previews.map((u) => (
                      <img key={u} src={u} alt="" className="h-14 w-11 object-cover" />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-grotesk text-[15px] font-semibold">📁 {g.folder}</p>
                    <p className="font-grotesk text-[13px] text-dim">
                      {g.files.length} foto{g.files.length === 1 ? '' : 's'}
                      {p && ` · el producto tiene ${p.images.length} ahora`}
                    </p>
                  </div>
                  <select
                    value={g.productId}
                    disabled={running || g.state === 'done'}
                    onChange={(e) => patch(g.folder, { productId: e.target.value, auto: false })}
                    className={cls('w-full border bg-surface px-3 py-2 font-grotesk text-[14px] lg:w-80', g.productId ? 'border-edge' : 'border-amber-400/60')}
                  >
                    <option value="">— No reconocida: elegí el producto —</option>
                    {products.map((x) => (
                      <option key={x.id} value={x.id}>{fullName(x)}</option>
                    ))}
                  </select>
                  <div className="w-36 shrink-0 text-right">
                    {g.state === 'idle' && (g.productId ? <Pill tone={g.auto ? 'green' : 'blue'}>{g.auto ? 'Reconocida' : 'Elegida'}</Pill> : <Pill tone="amber">Se saltea</Pill>)}
                    {g.state === 'uploading' && <Pill tone="blue">Subiendo {g.message}</Pill>}
                    {g.state === 'done' && <Pill tone="green">✓ {g.message}</Pill>}
                    {g.state === 'error' && <span className="font-grotesk text-[12px] text-red-400">{g.message}</span>}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 flex items-center gap-4">
            <button onClick={uploadAll} disabled={running || ready.length === 0} className={btn.primary}>
              {running ? 'Subiendo…' : `Subir ${totalPhotos} fotos a ${ready.length} productos`}
            </button>
            {mode === 'replace' && <span className="font-grotesk text-[13px] text-dim">Las fotos actuales de esos productos se reemplazan.</span>}
          </div>
        </>
      )}
    </div>
  );
}
