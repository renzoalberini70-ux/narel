'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { transferPrice } from '@/lib/catalog';
import { normName, stockKey, type CategoryDef, type DbProduct, type PromoDef, type SetCandidate, type SizeGroupDef, type StockMap } from '@/lib/store-types';
import { deleteProduct, duplicateProduct, saveProduct, type ProductInput } from '@/app/panel/actions';
import { isImageFile, uploadImages } from '@/lib/admin/upload-client';
import { Toggle, useAction, useToast, useUnsavedWarning } from '../client';
import { Field, SectionTitle, btn, cls, inputCls } from '../ui';
import { isoToInputDate, money, todayAR } from '../format';

type Props = {
  product?: DbProduct;
  categories: CategoryDef[];
  promos: PromoDef[];
  /** Para armar conjuntos (sin otros conjuntos: no se pueden anidar) */
  allProducts: SetCandidate[];
  settings: { transferDiscount: number; newDays: number; maxInstallments: number };
  published: boolean;
};

export function ProductForm({ product, categories, promos, allProducts, settings, published }: Props) {
  const router = useRouter();
  const toast = useToast();
  const { pending, exec } = useAction();
  const firstCat = categories[0];

  const [f, setF] = useState<ProductInput>(() =>
    product
      ? {
          id: product.id,
          name: product.name,
          variant: product.variant,
          category: product.category,
          addedAt: isoToInputDate(product.addedAt),
          description: product.description,
          details: product.details ?? [],
          price: product.price,
          compareAt: product.compareAt ?? null,
          cost: product.cost ?? null,
          installments: product.installments ?? null,
          promoId: product.promoId ?? null,
          sku: product.sku ?? '',
          visible: product.visible,
          images: product.images,
          videos: product.videos ?? [],
          sizeGroups: product.sizeGroups,
          stock: product.stock,
          includes: product.includes ?? [],
        }
      : {
          name: '',
          variant: '',
          category: firstCat?.id ?? '',
          addedAt: todayAR(),
          description: '',
          details: [],
          price: 0,
          compareAt: null,
          cost: null,
          installments: settings.maxInstallments > 1 ? settings.maxInstallments : null,
          promoId: null,
          sku: '',
          visible: true,
          images: [],
          videos: [],
          sizeGroups: [{ label: 'Talle', sizes: firstCat?.sizes ?? [] }],
          stock: {},
          includes: [],
        },
  );
  const [dirty, setDirty] = useState(false);
  const [sizesTouched, setSizesTouched] = useState(!!product);
  const [uploading, setUploading] = useState('');
  const [detailsText, setDetailsText] = useState((product?.details ?? []).join('\n'));
  const [videosText, setVideosText] = useState((product?.videos ?? []).join('\n'));
  const [includeSearch, setIncludeSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  useUnsavedWarning(dirty);

  const set = (patch: Partial<ProductInput>) => {
    setDirty(true);
    setF((x) => ({ ...x, ...patch }));
  };

  const category = categories.find((c) => c.id === f.category);
  const totalUnits = f.sizeGroups.reduce((a, g) => a + g.sizes.reduce((b, s) => b + (f.stock[stockKey(g.label, s)] ?? 0), 0), 0);
  const final = f.price ? transferPrice(f.price, settings.transferDiscount) : 0;
  const margin = f.cost && f.price ? Math.round(((final - f.cost) / final) * 100) : null;
  const isSet = f.includes.length > 0;
  const showSet = f.category === 'conjuntos' || isSet;

  // ── fotos ──
  const addFiles = async (list: FileList | File[]) => {
    const files = Array.from(list).filter(isImageFile).sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
    if (files.length === 0) return;
    try {
      setUploading(`Subiendo 0/${files.length}…`);
      const urls = await uploadImages(files, `${f.name} ${f.variant}`.trim() || 'producto', (d, t) => setUploading(`Subiendo ${d}/${t}…`));
      setDirty(true);
      setF((x) => ({ ...x, images: [...x.images, ...urls] }));
      toast(`${urls.length} foto${urls.length === 1 ? '' : 's'} agregada${urls.length === 1 ? '' : 's'} — acordate de guardar`);
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setUploading('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const moveImage = (i: number, d: -1 | 1) => {
    const imgs = [...f.images];
    const j = i + d;
    if (j < 0 || j >= imgs.length) return;
    [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
    set({ images: imgs });
  };

  // ── talles ──
  const setGroups = (groups: SizeGroupDef[]) => {
    setSizesTouched(true);
    set({ sizeGroups: groups });
  };
  const changeCategory = (id: string) => {
    const cat = categories.find((c) => c.id === id);
    if (!sizesTouched && cat && f.sizeGroups.length === 1) set({ category: id, sizeGroups: [{ label: f.sizeGroups[0].label, sizes: cat.sizes }] });
    else set({ category: id });
  };
  const setStock = (k: string, v: number) => set({ stock: { ...f.stock, [k]: Math.max(0, Math.floor(v) || 0) } });
  const renameGroup = (i: number, label: string) => {
    const old = f.sizeGroups[i];
    const stock: StockMap = { ...f.stock };
    for (const s of old.sizes) {
      stock[stockKey(label, s)] = f.stock[stockKey(old.label, s)] ?? 0;
    }
    setSizesTouched(true);
    set({ sizeGroups: f.sizeGroups.map((g, k) => (k === i ? { ...g, label } : g)), stock });
  };

  // ── conjunto: un grupo de talles por prenda, con el stock de esa prenda (compartido) ──
  const addInclude = (p: SetCandidate) => {
    const base = isSet ? f.sizeGroups : [];
    let label = p.categoryLabel.replace(/s$/i, '') || 'Prenda';
    if (base.some((g) => g.label === label)) label = `${label} ${base.length + 1}`;
    const stock: StockMap = isSet ? { ...f.stock } : {};
    for (const sz of p.sizes) stock[stockKey(label, sz)] = p.stock[sz] ?? 0;
    setSizesTouched(true);
    set({ includes: [...f.includes, p.id], sizeGroups: [...base, { label, sizes: p.sizes }], stock });
    setIncludeSearch('');
  };
  const removeInclude = (i: number) => {
    const includes = f.includes.filter((_, k) => k !== i);
    if (includes.length === 0) set({ includes, sizeGroups: [{ label: 'Talle', sizes: category?.sizes ?? [] }], stock: {} });
    else set({ includes, sizeGroups: f.sizeGroups.filter((_, k) => k !== i) });
  };

  const includeResults = useMemo(() => {
    const q = normName(includeSearch);
    if (!q) return [];
    return allProducts.filter((p) => p.id !== f.id && !f.includes.includes(p.id) && normName(`${p.name} ${p.variant}`).includes(q)).slice(0, 6);
  }, [includeSearch, allProducts, f.id, f.includes]);

  // ── guardar ──
  const submit = async () => {
    if (uploading) return toast('Esperá a que terminen de subir las fotos', true);
    const input: ProductInput = {
      ...f,
      details: detailsText.split('\n').map((s) => s.trim()).filter(Boolean),
      videos: videosText.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    const r = await exec(() => saveProduct(input), product ? 'Cambios guardados' : 'Producto creado');
    if (r?.ok) {
      setDirty(false);
      if (!product && 'id' in r) router.push(`/panel/productos/${r.id}`);
    }
  };

  return (
    <div className="max-w-5xl">
      {/* FOTOS */}
      <SectionTitle aside={<span className="font-mono text-[11px] text-dim">la primera es la principal · la segunda se ve al pasar el mouse</span>}>Fotos</SectionTitle>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addFiles(e.dataTransfer.files);
        }}
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6"
      >
        {f.images.map((src, i) => (
          <div key={src} className="group relative">
            <div className={cls('aspect-[4/5] overflow-hidden bg-raised', i === 0 && 'outline outline-2 outline-fg')}>
              <img src={src} alt="" className="h-full w-full object-cover" />
            </div>
            {i === 0 && <span className="absolute left-1 top-1 bg-fg px-1.5 py-0.5 font-mono text-[9px] uppercase text-canvas">Principal</span>}
            <div className="mt-1 flex items-center justify-between font-mono text-[12px]">
              <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la izquierda">←</button>
              {i !== 0 && (
                <button type="button" onClick={() => set({ images: [src, ...f.images.filter((x) => x !== src)] })} className="text-[10px] uppercase text-dim hover:text-fg">
                  Principal
                </button>
              )}
              <button type="button" onClick={() => moveImage(i, 1)} disabled={i === f.images.length - 1} className="px-1.5 hover:bg-raised disabled:opacity-30" aria-label="Mover a la derecha">→</button>
              <button type="button" onClick={() => set({ images: f.images.filter((x) => x !== src) })} className="px-1.5 text-red-400 hover:bg-red-500/10" aria-label="Quitar foto">×</button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={!!uploading}
          className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-silver-700 bg-surface p-2 text-center hover:border-fg"
        >
          <span className="text-2xl">⇪</span>
          <span className="font-grotesk text-[12px] font-semibold">{uploading || 'Agregar fotos'}</span>
          {!uploading && <span className="font-grotesk text-[11px] text-dim">o arrastralas acá</span>}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && addFiles(e.target.files)} />
      {f.images.length === 0 && <p className="mt-3 font-grotesk text-[13px] text-amber-200">Sin fotos el producto no se muestra en la tienda.</p>}

      {/* DATOS */}
      <SectionTitle>Datos</SectionTitle>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Nombre" className="md:col-span-2">
          <input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej: Buzo Oversize Bordado" className={inputCls} />
        </Field>
        <Field label="Color / variante" hint="Se muestra debajo del nombre. Para otro color, usá Duplicar.">
          <input value={f.variant} onChange={(e) => set({ variant: e.target.value })} placeholder="Ej: Negro · bordado plata" className={inputCls} />
        </Field>
        <Field label="Código / SKU (opcional)">
          <input value={f.sku ?? ''} onChange={(e) => set({ sku: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Categoría" hint={category ? `Talles: ${category.sizes.join(' · ') || '—'}${category.visible ? '' : ' · ⚠ esta sección está oculta en la tienda'}` : undefined}>
          <select value={f.category} onChange={(e) => changeCategory(e.target.value)} className={inputCls}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Fecha de ingreso" hint={`Lleva la etiqueta “Nuevo” durante ${settings.newDays} días.`}>
          <input type="date" value={f.addedAt} onChange={(e) => set({ addedAt: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Descripción" className="md:col-span-2">
          <textarea value={f.description} onChange={(e) => set({ description: e.target.value })} rows={4} placeholder="Tela, calce, con qué combina…" className={inputCls} />
        </Field>
        <Field label="Detalles (uno por línea)" className="md:col-span-2">
          <textarea value={detailsText} onChange={(e) => { setDirty(true); setDetailsText(e.target.value); }} rows={3} placeholder={'Algodón frizado\nCapucha con cordón'} className={inputCls} />
        </Field>
      </div>

      {/* PRECIO */}
      <SectionTitle>Precio y publicación</SectionTitle>
      <div className="grid gap-5 md:grid-cols-3">
        <Field label="Precio de lista" hint={final ? `Por transferencia: ${money(final)} (${Math.round(settings.transferDiscount * 100)}% OFF)` : 'Tarjeta / Mercado Pago'}>
          <input type="number" min={0} step={100} value={f.price || ''} onChange={(e) => set({ price: Number(e.target.value) || 0 })} className={inputCls} />
        </Field>
        <Field label="Precio anterior (tachado)" hint="Opcional. Para conjuntos o rebajas.">
          <input type="number" min={0} step={100} value={f.compareAt ?? ''} onChange={(e) => set({ compareAt: Number(e.target.value) || null })} className={inputCls} />
        </Field>
        <Field label="Cuotas sin interés" hint="Vacío = no muestra cuotas">
          <input type="number" min={0} max={24} value={f.installments ?? ''} onChange={(e) => set({ installments: Number(e.target.value) || null })} className={inputCls} />
        </Field>
        <Field label="Costo por unidad" hint={margin != null ? `Margen sobre precio transferencia: ${margin}%` : 'Solo lo ves vos. Sirve para calcular el margen.'}>
          <input type="number" min={0} step={100} value={f.cost ?? ''} onChange={(e) => set({ cost: Number(e.target.value) || null })} className={inputCls} />
        </Field>
        <Field label="Entra en combo 2x1">
          <select value={f.promoId ?? ''} onChange={(e) => set({ promoId: e.target.value || null })} className={inputCls}>
            <option value="">No</option>
            {promos.map((p) => <option key={p.id} value={p.id}>{p.qty} {p.title} · {money(p.total)}</option>)}
          </select>
        </Field>
        <div className="flex items-center gap-3 pt-6">
          <Toggle checked={f.visible} onChange={(v) => set({ visible: v })} label="Visible en la tienda" />
          <span className="font-grotesk text-[14px]">{f.visible ? 'Visible en la tienda' : 'Oculto (no se muestra)'}</span>
        </div>
      </div>

      {/* TALLES Y STOCK */}
      <SectionTitle
        aside={
          <div className="flex flex-wrap gap-2">
            {category && !isSet && (
              <button type="button" onClick={() => setGroups(f.sizeGroups.map((g, i) => (i === 0 ? { ...g, sizes: category.sizes } : g)))} className={btn.small}>
                Usar talles de {category.label}
              </button>
            )}
          </div>
        }
      >
        Talles y stock
      </SectionTitle>
      <div className="space-y-5">
        {f.sizeGroups.map((g, gi) => (
          <SizeGroupEditor
            key={gi}
            group={g}
            multiple={f.sizeGroups.length > 1}
            locked={isSet}
            stock={f.stock}
            onRename={(l) => renameGroup(gi, l)}
            onSizes={(sizes) => setGroups(f.sizeGroups.map((x, k) => (k === gi ? { ...x, sizes } : x)))}
            onStock={setStock}
            onRemove={!isSet && f.sizeGroups.length > 1 ? () => setGroups(f.sizeGroups.filter((_, k) => k !== gi)) : undefined}
          />
        ))}
        {isSet && (
          <p className="font-grotesk text-[13px] text-dim">
            Los talles y el stock son los de cada prenda: cada venta del conjunto descuenta una unidad de cada una. Si cambiás el stock acá, cambia también en la prenda suelta.
          </p>
        )}
        {showSet && !isSet && (
          <p className="font-grotesk text-[13px] text-dim">Sumá abajo las prendas que forman el conjunto: se usan sus talles y su stock.</p>
        )}
      </div>

      {/* CONJUNTO */}
      {showSet && (
        <>
          <SectionTitle>Prendas que forman el conjunto</SectionTitle>
          <p className="mb-3 font-grotesk text-[13px] text-dim">Cada prenda es un selector de talle en la ficha (en este orden) y aparece en “Incluye”, con link.</p>
          <ul className="mb-3 flex flex-wrap gap-2">
            {f.includes.map((id, i) => {
              const p = allProducts.find((x) => x.id === id);
              return (
                <li key={id} className="flex items-center gap-2 rounded-lg border border-edge bg-surface px-3 py-1.5 font-grotesk text-[13px]">
                  {p ? `${p.name} · ${p.variant}` : 'Producto borrado'}
                  <button type="button" onClick={() => removeInclude(i)} className="text-dim hover:text-red-400" aria-label="Sacar del conjunto">×</button>
                </li>
              );
            })}
          </ul>
          <div className="relative max-w-md">
            <input value={includeSearch} onChange={(e) => setIncludeSearch(e.target.value)} placeholder="Buscar prenda para sumar…" className={inputCls} />
            {includeResults.length > 0 && (
              <ul className="absolute inset-x-0 z-20 border border-t-0 border-edge bg-surface shadow-lg">
                {includeResults.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => addInclude(p)} className="block w-full px-4 py-2 text-left font-grotesk text-[14px] hover:bg-canvas">
                      {p.name} <span className="text-dim">· {p.variant}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <details className="mt-10">
        <summary className="cursor-pointer font-grotesk text-micro uppercase text-dim hover:text-fg">Avanzado: videos</summary>
        <Field label="Videos (uno por línea)" hint="Rutas de archivos .mp4 en /public/videos (ej: /videos/drop.mp4). Las fotos funcionan como portada de cada video." className="mt-4">
          <textarea value={videosText} onChange={(e) => { setDirty(true); setVideosText(e.target.value); }} rows={2} className={`${inputCls} font-mono text-[13px]`} />
        </Field>
      </details>

      {/* barra fija */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-edge bg-canvas/95 px-4 py-4 backdrop-blur md:px-10 lg:left-64 xl:px-14">
        <div className="flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2">
          <button onClick={submit} disabled={pending || !!uploading} className={btn.primary}>
            {pending ? 'Guardando…' : product ? 'Guardar cambios' : 'Crear producto'}
          </button>
          <span className="font-mono text-[12px] text-dim">{totalUnits} unidades en total{dirty ? ' · sin guardar' : ''}</span>
          {product && published && (
            <Link href={`/producto/${product.slug}`} target="_blank" className={btn.link}>Ver en la tienda ↗</Link>
          )}
          {product && (
            <div className="ml-auto flex items-center gap-5">
              <button
                type="button"
                disabled={pending}
                onClick={async () => {
                  const r = await exec(() => duplicateProduct(product.id), 'Copia creada (oculta, sin fotos ni stock)');
                  if (r?.ok && 'id' in r) router.push(`/panel/productos/${r.id}`);
                }}
                className={btn.link}
              >
                Duplicar
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={async () => {
                  if (!confirm(`¿Eliminar “${product.name} · ${product.variant}”? No se puede deshacer.`)) return;
                  const r = await exec(() => deleteProduct(product.id), 'Producto eliminado');
                  if (r?.ok) {
                    setDirty(false);
                    router.push('/panel/productos');
                  }
                }}
                className={btn.danger}
              >
                Eliminar producto
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SizeGroupEditor({
  group,
  multiple,
  locked = false,
  stock,
  onRename,
  onSizes,
  onStock,
  onRemove,
}: {
  group: SizeGroupDef;
  multiple: boolean;
  /** Conjunto: los talles vienen de la prenda, solo se edita el nombre y el stock. */
  locked?: boolean;
  stock: StockMap;
  onRename: (l: string) => void;
  onSizes: (s: string[]) => void;
  onStock: (k: string, v: number) => void;
  onRemove?: () => void;
}) {
  const [add, setAdd] = useState('');
  const addSize = () => {
    const vals = add.split(/[,\s]+/).map((s) => s.trim().toUpperCase()).filter((s) => s && !group.sizes.includes(s));
    if (vals.length) onSizes([...group.sizes, ...vals]);
    setAdd('');
  };
  const total = group.sizes.reduce((a, s) => a + (stock[stockKey(group.label, s)] ?? 0), 0);
  return (
    <div className="rounded-lg border border-edge bg-surface p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {multiple ? (
          <input value={group.label} onChange={(e) => onRename(e.target.value)} className="w-40 border border-edge px-3 py-2 font-grotesk text-[14px] font-semibold" aria-label="Nombre del grupo" />
        ) : (
          <span className="font-grotesk text-micro uppercase text-dim">Stock por talle</span>
        )}
        <span className="font-mono text-[12px] text-dim">{total} u.</span>
        {onRemove && <button type="button" onClick={onRemove} className="ml-auto font-mono text-[11px] text-red-400 hover:underline">Quitar grupo</button>}
      </div>
      <div className="flex flex-wrap gap-3">
        {group.sizes.map((s, i) => {
          const k = stockKey(group.label, s);
          return (
            <div key={s} className="flex flex-col items-center">
              <div className="mb-1 flex items-center gap-1">
                {!locked && <button type="button" disabled={i === 0} onClick={() => { const a = [...group.sizes]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; onSizes(a); }} className="font-mono text-[10px] text-dim disabled:opacity-0" aria-label="Mover talle">‹</button>}
                <span className="font-mono text-[12px] font-medium">{s}</span>
                {!locked && <button type="button" onClick={() => onSizes(group.sizes.filter((x) => x !== s))} className="font-mono text-[11px] text-dim hover:text-red-400" aria-label={`Quitar talle ${s}`}>×</button>}
              </div>
              <input
                type="number"
                min={0}
                value={stock[k] ?? 0}
                onFocus={(e) => e.target.select()}
                onChange={(e) => onStock(k, Number(e.target.value))}
                className={cls('w-16 border px-2 py-2 text-center font-mono text-[14px] focus:border-fg focus:outline-none', (stock[k] ?? 0) === 0 ? 'border-red-500/40 bg-red-500/10' : 'border-edge')}
              />
            </div>
          );
        })}
        {!locked && <div className="flex flex-col justify-end">
          <div className="flex">
            <input
              value={add}
              onChange={(e) => setAdd(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSize())}
              placeholder="+ talle"
              className="w-20 border border-edge px-2 py-2 font-mono text-[13px] uppercase"
            />
            <button type="button" onClick={addSize} className="border border-l-0 border-edge px-3 font-mono text-[13px] hover:bg-canvas">OK</button>
          </div>
        </div>}
      </div>
    </div>
  );
}
