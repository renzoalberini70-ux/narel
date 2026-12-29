'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { parseTable, planImport, readLines, stockToCsv, suggestCategory, unknownCategories, type ImportOptions } from '@/lib/admin/importer';
import { normName, type CategoryDef, type DbProduct, type PromoDef } from '@/lib/store-types';
import { applyImport } from '@/app/panel/actions';
import { useAction } from '../client';
import { Field, Pill, SectionTitle, btn, cls, inputCls } from '../ui';
import { money } from '../format';
import { downloadText } from './ExportStockButton';
import { readXlsx, type XlsxImage } from '@/lib/admin/xlsx';
import { uploadImages } from '@/lib/admin/upload-client';
import { setProductImages } from '@/app/panel/actions';

type P = Pick<DbProduct, 'id' | 'name' | 'variant' | 'category' | 'price' | 'sizeGroups' | 'stock' | 'description' | 'details' | 'promoId'>;

const TEMPLATE = [
  'Producto;Color;Categoría;Precio;Combo;Descripción;Medidas;S;M;L;XL;XXL',
  'Buzo Frizado GU;Negro;Buzos;38000;;Buzo de frizado con capucha y bolsillo canguro.;"TALLE S\nLargo: 68 cm\nAncho: 56 cm\nTALLE M\nLargo: 70 cm\nAncho: 58 cm";2;4;4;2;1',
  'Buzo Frizado GU;Gris;Buzos;38000;;Buzo de frizado con capucha y bolsillo canguro.;;1;3;3;1;0',
  'Boxy Promo;Negro;Boxys;17999;Boxys;Remera boxy fit.;;3;5;5;3;1',
].join('\r\n');

export function ImportView({ products, categories, promos }: { products: P[]; categories: CategoryDef[]; promos: PromoDef[] }) {
  const { pending, exec } = useAction();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [opts, setOpts] = useState<ImportOptions>({ mode: 'set', create: true, defaultCategory: '' });
  const [done, setDone] = useState('');
  const [pendingItems, setPendingItems] = useState<{ id: string; label: string }[]>([]);
  // fotos que venían dentro del Excel, por fila de la planilla
  const [images, setImages] = useState<Map<number, XlsxImage[]>>(new Map());
  const [photoStatus, setPhotoStatus] = useState('');
  const thumbs = useMemo(() => {
    const m = new Map<File, string>();
    for (const list of Array.from(images.values())) for (const im of list) m.set(im.file, URL.createObjectURL(im.file));
    return m;
  }, [images]);
  useEffect(() => () => Array.from(thumbs.values()).forEach((u) => URL.revokeObjectURL(u)), [thumbs]);
  const photosOf = (line: { row: number; rows?: number[] }) => (line.rows ?? [line.row]).flatMap((r) => images.get(r) ?? []);
  const totalPhotos = Array.from(images.values()).reduce((n, l) => n + l.length, 0);

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    const sheet = parseTable(text);
    const { lines, errors } = readLines(sheet);
    return { sheet, lines, errors, plan: planImport(lines, products, categories, promos, opts) };
  }, [text, products, categories, promos, opts]);

  // solo importan las categorías de las filas que crean productos nuevos
  const unknown = useMemo(
    () => (parsed && opts.create ? unknownCategories(parsed.plan.filter((p) => !p.productId).map((p) => p.line), categories) : []),
    [parsed, opts.create, categories],
  );

  const noPrice = parsed ? parsed.plan.filter((p) => p.noPrice).length : 0;

  const counts = parsed
    ? {
        update: parsed.plan.filter((p) => p.status === 'update').length,
        create: parsed.plan.filter((p) => p.status === 'create').length,
        error: parsed.plan.filter((p) => p.status === 'error').length,
        same: parsed.plan.filter((p) => p.status === 'same').length,
        photosOnly: parsed.plan.filter((p) => p.status === 'same' && photosOf(p.line).length > 0).length,
      }
    : null;

  const onFile = async (file: File) => {
    setFileName(file.name);
    if (/\.xls$/i.test(file.name)) {
      setText('');
      alert('Ese archivo es un Excel viejo (.xls). Abrilo en Excel y guardalo como "Libro de Excel (.xlsx)" o como CSV, o copiá las celdas y pegalas en el cuadro.');
      return;
    }
    const buf = await file.arrayBuffer();
    if (/\.xlsx$/i.test(file.name)) {
      try {
        const x = await readXlsx(buf);
        setImages(x.images);
        setText(x.text);
        setDone('');
      } catch (e) {
        setText('');
        setImages(new Map());
        alert(`${(e as Error).message}. Probá copiando las celdas y pegándolas en el cuadro.`);
      }
      return;
    }
    setImages(new Map());
    // Excel en Windows guarda los CSV en Latin-1: si UTF-8 da caracteres rotos, reintentamos
    let t = new TextDecoder('utf-8').decode(buf);
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
    setText(t);
    setDone('');
  };

  const apply = async () => {
    if (!parsed) return;
    const r = await exec(() => applyImport(parsed.lines, opts));
    if (r?.ok && 'updated' in r) {
      // fotos del Excel → a cada prenda (se agregan a las que ya tenga; la primera queda como principal si no tenía)
      const jobs = parsed.plan
        .filter((p) => p.status !== 'error' && r.ids[p.line.row] && photosOf(p.line).length)
        .map((p) => ({ id: r.ids[p.line.row], label: p.label, files: photosOf(p.line).map((im) => im.file) }));
      const failed: string[] = [];
      let up = 0;
      for (const [k, j] of jobs.entries()) {
        setPhotoStatus(`Subiendo fotos: ${k + 1} de ${jobs.length} prendas…`);
        try {
          const urls = await uploadImages(j.files, j.label);
          const res = await setProductImages(j.id, urls, 'append');
          if (!res.ok) throw new Error(res.error);
          up += urls.length;
        } catch {
          failed.push(j.label);
        }
      }
      setPhotoStatus(
        jobs.length
          ? `Fotos: se subieron ${up}.${failed.length ? ` No se pudieron subir las de: ${failed.join(', ')} (cargalas desde la ficha).` : ''}`
          : '',
      );
      setImages(new Map());
      setPendingItems('pending' in r ? r.pending : []);
      setDone(`Listo: ${r.updated} producto${r.updated === 1 ? '' : 's'} actualizado${r.updated === 1 ? '' : 's'} y ${r.created} nuevo${r.created === 1 ? '' : 's'}.`);
      setText('');
      setFileName('');
    }
  };

  return (
    <div className="max-w-6xl">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <textarea
            value={text}
            onChange={(e) => { setText(e.target.value); setDone(''); setImages(new Map()); }}
            rows={10}
            placeholder={'Pegá acá las celdas copiadas de Excel, por ejemplo:\n\nProducto\tColor\tCategoría\tPrecio\tS\tM\tL\nBuzo Frizado GU\tNegro\tBuzos\t38000\t2\t4\t4'}
            className={`${inputCls} font-mono text-[13px]`}
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className={`${btn.outline} cursor-pointer`}>
              Subir Excel o CSV
              <input type="file" accept=".csv,.tsv,.txt,.xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            </label>
            {fileName && <span className="font-mono text-[12px] text-dim">{fileName}</span>}
            {text && <button onClick={() => { setText(''); setFileName(''); }} className={btn.link}>Limpiar</button>}
          </div>
        </div>

        <aside className="space-y-5 rounded-lg border border-edge bg-surface p-5">
          <Field label="¿Qué hacer con las cantidades?">
            <div className="space-y-2 font-grotesk text-[14px]">
              <label className="flex gap-2">
                <input type="radio" checked={opts.mode === 'set'} onChange={() => setOpts({ ...opts, mode: 'set' })} />
                <span><strong>Reemplazar</strong> — la planilla es el stock real (conteo).</span>
              </label>
              <label className="flex gap-2">
                <input type="radio" checked={opts.mode === 'add'} onChange={() => setOpts({ ...opts, mode: 'add' })} />
                <span><strong>Sumar</strong> — es mercadería que entró.</span>
              </label>
            </div>
          </Field>
          <label className="flex gap-2 font-grotesk text-[14px]">
            <input type="checkbox" checked={opts.create} onChange={(e) => setOpts({ ...opts, create: e.target.checked })} />
            <span>Crear los productos que no existen</span>
          </label>
          <div className="space-y-2 border-t border-edge pt-4">
            <button onClick={() => downloadText('planilla-modelo-narel.csv', '﻿' + TEMPLATE)} className={`${btn.small} w-full`}>Descargar planilla modelo</button>
            <button onClick={() => downloadText(`narel-stock-${new Date().toISOString().slice(0, 10)}.csv`, stockToCsv(products, categories))} className={`${btn.small} w-full`}>
              Descargar stock actual
            </button>
          </div>
        </aside>
      </div>

      <details className="mt-6 rounded-lg border border-edge bg-surface px-5 py-4">
        <summary className="cursor-pointer font-grotesk text-micro uppercase">Cómo armar la planilla</summary>
        <div className="mt-3 space-y-2 font-grotesk text-[14px] leading-relaxed text-dim">
          <p><strong className="text-fg">Columnas que entiende:</strong> Producto (obligatoria), Color, Categoría, Precio, Precio anterior, Costo, SKU, Combo, Descripción, Medidas y una columna por talle (S, M, L, 40, 42…).</p>
          <p><strong className="text-fg">Combo:</strong> el nombre del combo del Sector 2x1 al que entra la prenda{promos.length > 0 && ` (${promos.filter((p) => p.visible).map((p) => p.title).join(', ') || promos[0].title})`}, sin importar mayúsculas ni tildes. Si no existe, esa fila no se importa. Vacío = no cambia nada.</p>
          <p><strong className="text-fg">Medidas:</strong> todo en una celda, un renglón por línea (Alt+Enter): “TALLE S”, abajo “Largo: 68 cm”, “Ancho: 56 cm”… y después “TALLE M”. En la tienda salen en el botón “Ver medidas”.</p>
          <p><strong className="text-fg">Fotos:</strong> pegalas dentro del Excel, en la fila de la prenda (flotando o “colocadas en la celda”). La primera queda como principal.</p>
          <p>También sirve el formato “largo”: una fila por talle con columnas <strong className="text-fg">Producto · Color · Talle · Stock</strong>.</p>
          <p>Los productos se reconocen por <strong className="text-fg">Producto + Color</strong> (sin importar mayúsculas ni tildes), igual que las carpetas de Fotos masivas. Las celdas vacías no cambian nada.</p>
          <p>Para conjuntos usá encabezados como “Campera M” o “Baggy 42”.</p>
          <p>Si la <strong className="text-fg">Categoría</strong> no existe, se crea sola. Los talles nuevos (por ejemplo 34 o 36) se suman solos al producto y a la lista de talles de su categoría.</p>
        </div>
      </details>

      {done && <p className="mt-6 bg-emerald-400/15 px-5 py-4 font-grotesk text-[15px] text-emerald-300">{done}</p>}
      {photoStatus && <p className="mt-3 bg-raised px-5 py-3 font-grotesk text-[14px]">{photoStatus}</p>}
      {done && pendingItems.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/10 px-5 py-4">
          <p className="font-grotesk text-[14px] font-semibold text-amber-200">Prendas para completar ({pendingItems.length})</p>
          <p className="mt-1 font-grotesk text-[13px] text-dim">Se crearon ocultas y sin precio. Entrá a cada una, cargale el precio (y las fotos) y prendela para que se vea en la tienda.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pendingItems.map((p) => (
              <li key={p.id}>
                <Link href={`/panel/productos/${p.id}`} className={btn.small}>{p.label} →</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {parsed && (
        <>
          <SectionTitle
            aside={
              counts && (
                <div className="flex flex-wrap gap-2">
                  <Pill tone="blue">{counts.update} a actualizar</Pill>
                  <Pill tone="green">{counts.create} nuevos</Pill>
                  {counts.same > 0 && <Pill>{counts.same} sin cambios</Pill>}
                  {counts.error > 0 && <Pill tone="red">{counts.error} con error</Pill>}
                </div>
              )
            }
          >
            Vista previa
          </SectionTitle>

          {totalPhotos > 0 && (
            <p className="mb-4 bg-raised px-5 py-3 font-grotesk text-[14px]">
              El Excel trae <strong>{totalPhotos} foto{totalPhotos === 1 ? '' : 's'}</strong>: cada una se sube a la prenda de su fila (las ves en la vista previa). Si la prenda ya tenía fotos, se agregan al final.
            </p>
          )}

          {noPrice > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-4 rounded-lg border border-amber-400/40 bg-amber-400/10 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="font-grotesk text-[14px] font-semibold text-amber-200">
                  {noPrice} prenda{noPrice === 1 ? '' : 's'} nueva{noPrice === 1 ? '' : 's'} sin precio
                </p>
                <p className="mt-1 font-grotesk text-[13px] text-dim">
                  {opts.allowNoPrice
                    ? 'Se van a crear OCULTAS y sin precio. Después entrás a cada una, le cargás el precio y la prendés.'
                    : '¿Querés crearlas igual, ocultas, y completarles el precio después? Si no, se saltean.'}
                </p>
              </div>
              {opts.allowNoPrice ? (
                <button onClick={() => setOpts({ ...opts, allowNoPrice: false })} className={btn.link}>No, saltearlas</button>
              ) : (
                <button onClick={() => setOpts({ ...opts, allowNoPrice: true })} className={btn.small}>Sí, crearlas ocultas</button>
              )}
            </div>
          )}

          {unknown.length > 0 && (
            <div className="mb-4 rounded-lg border border-amber-400/40 bg-amber-400/10 px-5 py-4">
              <p className="font-grotesk text-[14px] font-semibold text-amber-200">Categorías nuevas</p>
              <p className="mt-1 font-grotesk text-[13px] text-dim">Estas no existen en la tienda: se crean solas al aplicar, con los talles de la planilla. Si alguna en realidad es una que ya tenés, elegila acá.</p>
              <ul className="mt-3 space-y-2">
                {unknown.map((u) => {
                  const key = normName(u);
                  const sug = suggestCategory(categories, u);
                  return (
                    <li key={key} className="flex flex-wrap items-center gap-3 font-grotesk text-[14px]">
                      <span className="min-w-32">“{u}” →</span>
                      <select
                        value={opts.categoryMap?.[key] ?? ''}
                        onChange={(e) => setOpts({ ...opts, categoryMap: { ...opts.categoryMap, [key]: e.target.value } })}
                        className={`${inputCls} max-w-xs`}
                      >
                        <option value="">Crear categoría nueva “{u}”</option>
                        {sug && <option value={sug.id}>{sug.label} (la más parecida)</option>}
                        {categories.filter((c) => c.id !== sug?.id).map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                      {sug && !opts.categoryMap?.[key] && (
                        <button onClick={() => setOpts({ ...opts, categoryMap: { ...opts.categoryMap, [key]: sug.id } })} className={btn.small}>
                          ¿Es {sug.label}? Usar
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {parsed.errors.length > 0 && (
            <ul className="mb-4 space-y-1 bg-red-500/10 px-5 py-3 font-grotesk text-[13px] text-red-400">
              {parsed.errors.slice(0, 12).map((e) => <li key={e}>{e}</li>)}
              {parsed.errors.length > 12 && <li>…y {parsed.errors.length - 12} más</li>}
            </ul>
          )}

          {parsed.plan.length === 0 ? (
            <p className="font-grotesk text-[14px] text-dim">No se encontraron filas con productos. Revisá que la primera fila tenga los títulos.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-edge bg-surface">
              <table className="w-full min-w-[720px] font-grotesk text-[14px]">
                <thead>
                  <tr className="border-b border-edge text-left font-grotesk text-micro uppercase text-dim">
                    <th className="px-4 py-3">Fila</th>
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3">Qué pasa</th>
                    <th className="px-4 py-3">Cambios</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.plan.map((p) => (
                    <tr key={`${p.row}-${p.label}`} className={cls('border-b border-edge align-top last:border-0', p.status === 'error' && 'bg-red-500/5')}>
                      <td className="px-4 py-3 font-mono text-[12px] text-dim">{p.row}</td>
                      <td className="px-4 py-3 font-semibold">{p.label}</td>
                      <td className="px-4 py-3">
                        <Pill tone={p.status === 'update' ? 'blue' : p.status === 'create' ? 'green' : p.status === 'error' ? 'red' : 'neutral'}>
                          {p.status === 'update' ? 'Actualiza' : p.status === 'create' ? 'Nuevo' : p.status === 'error' ? 'No se importa' : 'Igual'}
                        </Pill>
                        {p.message && <p className="mt-1 text-[12px] text-dim">{p.message}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {p.price && <span className="bg-raised px-2 py-0.5 font-mono text-[11px]">precio {money(p.price.before)} → {money(p.price.after)}</span>}
                          {p.status === 'create' && p.line.price && <span className="bg-raised px-2 py-0.5 font-mono text-[11px]">{money(p.line.price)}</span>}
                          {p.combo && <span className="bg-raised px-2 py-0.5 font-mono text-[11px]">combo {p.combo.label}</span>}
                          {(p.status === 'create' ? !!p.line.description : p.text?.description) && <span className="bg-raised px-2 py-0.5 font-mono text-[11px]">descripción</span>}
                          {(p.status === 'create' ? !!p.line.details : p.text?.details) && <span className="bg-raised px-2 py-0.5 font-mono text-[11px]">medidas</span>}
                          {photosOf(p.line).map((im) => (
                            <img key={im.name} src={thumbs.get(im.file)} alt="" className="h-12 w-10 rounded object-cover" />
                          ))}
                          {p.changes.map((c) => (
                            <span key={c.key} className={cls('px-2 py-0.5 font-mono text-[11px]', c.added ? 'bg-amber-400/15' : 'bg-raised')}>
                              {c.size}: {p.status === 'create' ? c.after : `${c.before} → ${c.after}`}
                              {c.added && ' (talle nuevo)'}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 flex items-center gap-4">
            <button onClick={apply} disabled={pending || !!photoStatus.startsWith('Subiendo') || !counts || counts.update + counts.create + counts.photosOnly === 0} className={btn.primary}>
              {pending ? 'Guardando…' : photoStatus.startsWith('Subiendo') ? photoStatus : `Aplicar ${counts ? counts.update + counts.create + counts.photosOnly : 0} cambios`}
            </button>
            {counts && counts.error > 0 && <span className="font-grotesk text-[13px] text-dim">Las filas con error se saltean.</span>}
          </div>
        </>
      )}
    </div>
  );
}
