// Importación de stock desde Excel / CSV. Lógica pura: la usa la vista previa (navegador)
// y el servidor al aplicar, así lo que ves es exactamente lo que se guarda.
import { fullName, normName, slugify, stockKey, type CategoryDef, type DbProduct, type PromoDef } from '@/lib/store-types';

export type Sheet = { headers: string[]; rows: string[][] };

/** Lee CSV / TSV (lo que queda al copiar y pegar desde Excel). Detecta el separador. */
export function parseTable(text: string): Sheet {
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return { headers: [], rows: [] };
  const first = clean.split('\n')[0];
  const counts = { '\t': first.split('\t').length, ';': first.split(';').length, ',': first.split(',').length };
  const sep = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]) as '\t' | ';' | ',';

  const out: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell.trim());
  out.push(row);
  const rows = out.filter((r) => r.some((c) => c !== ''));
  return { headers: rows[0] ?? [], rows: rows.slice(1) };
}

const ALIASES: Record<string, string[]> = {
  name: ['producto', 'nombre', 'prenda', 'articulo', 'modelo'],
  description: ['descripcion', 'descripcion del producto', 'texto'],
  details: ['medidas', 'detalles', 'guia de talles', 'tabla de talles', 'tabla de medidas'],
  variant: ['color', 'variante', 'colores'],
  category: ['categoria', 'seccion', 'rubro', 'tipo'],
  price: ['precio', 'precio lista', 'precio de lista', 'precio venta', 'pvp'],
  compareAt: ['precio anterior', 'antes', 'precio tachado'],
  cost: ['costo', 'precio costo', 'costo unitario'],
  sku: ['sku', 'codigo', 'cod'],
  combo: ['combo', 'promo', '2x1', 'sector 2x1'],
  size: ['talle', 'talla', 'size'],
  qty: ['stock', 'cantidad', 'unidades', 'cant'],
  ignore: ['total', 'total unidades', 'observaciones', 'notas', 'foto', 'fotos', 'imagen', 'imagenes', 'foto principal', 'link foto'],
};

function columnRole(h: string) {
  const n = normName(h);
  for (const [role, names] of Object.entries(ALIASES)) if (names.includes(n)) return role;
  return 'size';
}

/** "$ 27.000" → 27000 · "27000,50" → 27001 */
export function parseMoney(v: string): number | undefined {
  const s = v.replace(/[^\d.,]/g, '');
  if (!s) return undefined;
  const n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n) : undefined;
}

function parseQty(v: string): number | undefined {
  const s = v.trim();
  if (s === '' || s === '-') return undefined;
  if (/^(sin stock|agotado|no hay)$/i.test(s)) return 0;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : NaN;
}

export type ImportLine = {
  row: number;
  name: string;
  variant: string;
  category?: string;
  price?: number;
  compareAt?: number;
  cost?: number;
  sku?: string;
  /** Combo del Sector 2x1 al que entra (título o slug). Vacío = no se toca. */
  combo?: string;
  /** Texto de la ficha (vacío en la planilla = no se toca). */
  description?: string;
  /** Medidas / detalles: un renglón por línea de la celda (Alt+Enter en Excel). */
  details?: string[];
  /** talle → cantidad (en el orden de las columnas) */
  sizes: [string, number][];
  /** Todas las filas de la planilla que son de esta prenda (formato largo: una por talle). */
  rows?: number[];
};

/** Convierte la planilla en renglones por producto. Acepta formato ancho (una columna por talle) o largo (columna Talle + Stock). */
export function readLines(input: Sheet): { lines: ImportLine[]; errors: string[] } {
  const errors: string[] = [];
  // los títulos pueden no estar en la primera fila (ej: un título arriba): se buscan en las primeras 10
  const all = [input.headers, ...input.rows];
  const h = all.slice(0, 10).findIndex((r) => r.some((c) => ALIASES.name.includes(normName(c))));
  const skip = Math.max(0, h);
  const sheet = { headers: all[skip], rows: all.slice(skip + 1) };
  const roles = sheet.headers.map(columnRole);
  const idx = (role: string) => roles.indexOf(role);
  const iName = idx('name');
  if (iName < 0) return { lines: [], errors: ['Falta la columna "Producto" (o "Nombre") en la primera fila.'] };
  const iSize = sheet.headers.findIndex((h) => ALIASES.size.includes(normName(h)));
  const long = iSize >= 0 && idx('qty') >= 0;

  const byKey = new Map<string, ImportLine>();
  const lines: ImportLine[] = [];
  let lastName = '';
  sheet.rows.forEach((row, i) => {
    const rowNum = i + 2 + skip;
    // los renglones dentro de una celda solo valen en Descripción y Medidas; en el resto se juntan
    const r = row.map((c, k) => (roles[k] === 'details' || roles[k] === 'description' ? c : c.replace(/\s*\n\s*/g, ' ')));
    // "el nombre va solo en la primera fila; las de abajo son de la misma prenda"
    const own = (r[iName] ?? '').trim();
    const hasData = r.some((c, k) => k !== iName && c.trim() !== '');
    const name = own || (hasData ? lastName : '');
    if (!name) return;
    lastName = name;
    const get = (role: string) => {
      const k = idx(role);
      return k >= 0 ? (r[k] ?? '').trim() : '';
    };
    const variant = get('variant');
    const key = normName(`${name} ${variant}`);
    let line = byKey.get(key);
    if (!line) {
      line = { row: rowNum, name, variant, sizes: [], rows: [] };
      byKey.set(key, line);
      lines.push(line);
    }
    line.rows!.push(rowNum);
    if (get('category')) line.category = get('category');
    const price = parseMoney(get('price'));
    if (price != null) line.price = price;
    const compareAt = parseMoney(get('compareAt'));
    if (compareAt != null) line.compareAt = compareAt;
    const cost = parseMoney(get('cost'));
    if (cost != null) line.cost = cost;
    if (get('sku')) line.sku = get('sku');
    if (get('combo')) line.combo = get('combo');
    if (get('description')) line.description = get('description');
    const details = get('details').split('\n').map((d) => d.trim()).filter(Boolean);
    // formato largo (una fila por talle): vale la primera celda con medidas, por si las repiten en cada fila
    if (details.length && !line.details) line.details = details;

    if (long) {
      const size = (r[iSize] ?? '').trim();
      const q = parseQty(get('qty'));
      if (!size) return;
      if (q == null) return;
      if (Number.isNaN(q)) errors.push(`Fila ${rowNum}: cantidad inválida para ${name} talle ${size}`);
      else line.sizes.push([size.toUpperCase(), q]);
    } else {
      roles.forEach((role, k) => {
        if (role !== 'size' || k === iSize) return;
        const q = parseQty(r[k] ?? '');
        if (q == null) return;
        const size = sheet.headers[k].trim().toUpperCase();
        if (Number.isNaN(q)) errors.push(`Fila ${rowNum}: "${r[k]}" no es una cantidad (talle ${size} de ${name})`);
        else line.sizes.push([size, q]);
      });
    }
  });
  return { lines, errors };
}

export type ImportOptions = {
  mode: 'set' | 'add';
  create: boolean;
  defaultCategory: string;
  /** Categorías de la planilla que no se reconocen → categoría elegida en el panel (clave: normName del texto). */
  categoryMap?: Record<string, string>;
  /** Crear igual las prendas nuevas sin precio: quedan ocultas hasta que se les cargue el precio. */
  allowNoPrice?: boolean;
  /** Las categorías de la planilla que no existen se crean solas (salvo que se elija una existente). Por defecto: sí. */
  createCategories?: boolean;
};

/** Talle "de verdad" para sumar a la lista de talles de una categoría (S, XL, 42, ÚNICO…). Deja afuera textos como "A definir". */
export const isRealSize = (s: string) => /^[\p{L}\d]{1,5}$/u.test(s.trim());

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
/** Ordena talles: números de menor a mayor, letras S-M-L-XL, el resto al final. */
export function sortSizes(sizes: string[]) {
  const rank = (s: string) => {
    const n = Number(s);
    if (Number.isFinite(n)) return n;
    const i = SIZE_ORDER.indexOf(s.toUpperCase());
    return i >= 0 ? 1000 + i : 2000;
  };
  return [...sizes].sort((a, b) => rank(a) - rank(b));
}

export type PlanChange = { key: string; size: string; before: number; after: number; added?: boolean };

export type PlanItem = {
  row: number;
  label: string;
  status: 'update' | 'create' | 'error' | 'same';
  /** Prenda nueva sin precio (se crea oculta). */
  noPrice?: boolean;
  productId?: string;
  categoryId?: string;
  /** Nombre de la categoría que se crea con esta importación (no existía). */
  newCategory?: string;
  message?: string;
  changes: PlanChange[];
  price?: { before: number; after: number };
  /** Combo que se le asigna. */
  combo?: { id: string; label: string };
  /** Cambia la descripción y / o las medidas de la ficha. */
  text?: { description: boolean; details: boolean };
  line: ImportLine;
};

type ProductLite = Pick<DbProduct, 'id' | 'name' | 'variant' | 'sizeGroups' | 'stock' | 'price'> & Partial<Pick<DbProduct, 'description' | 'details' | 'promoId'>>;

export function findProduct(products: ProductLite[], name: string, variant: string): ProductLite | 'ambiguous' | null {
  const target = normName(variant ? `${name} ${variant}` : name);
  const exact = products.filter((p) => normName(fullName(p)) === target || normName(`${p.name} ${p.variant}`) === target);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return 'ambiguous';
  if (!variant) {
    const byName = products.filter((p) => normName(p.name) === target);
    if (byName.length === 1) return byName[0];
    if (byName.length > 1) return 'ambiguous';
  }
  return null;
}

/** Formas singulares posibles de un nombre: "baggies" → baggie / baggy, "pantalones" → pantalon, "boxys" → boxy. */
function stems(s: string): Set<string> {
  const n = normName(s).replace(/\s+/g, '');
  const out = new Set([n]);
  if (n.endsWith('ies')) out.add(n.slice(0, -3) + 'y');
  if (n.endsWith('es')) out.add(n.slice(0, -2));
  if (n.endsWith('s')) out.add(n.slice(0, -1));
  for (const x of Array.from(out)) if (x.endsWith('ie')) out.add(x.slice(0, -2) + 'y');
  return out;
}
const sameWord = (a: string, b: string) => {
  const sa = stems(a);
  return Array.from(stems(b)).some((x) => sa.has(x));
};

/** Categoría por id o nombre, sin importar mayúsculas, tildes ni singular / plural ("Baggy" = "Baggies"). */
export function findCategory(categories: CategoryDef[], v?: string, map?: Record<string, string>) {
  if (!v) return undefined;
  const mapped = map?.[normName(v)];
  if (mapped) return categories.find((c) => c.id === mapped);
  const n = normName(v);
  return (
    categories.find((c) => normName(c.id) === n || normName(c.label) === n) ??
    categories.find((c) => sameWord(c.id, v) || sameWord(c.label, v))
  );
}

/** Palabras que no son el nombre de la categoría pero dicen cuál es ("Short" → Bermudas). */
const CATEGORY_HINTS: Record<string, string[]> = {
  bermuda: ['short', 'shorts'],
  accesorio: ['gorra', 'gorro', 'billetera', 'cinto', 'cinturon', 'rinonera', 'bolso', 'mochila', 'media', 'medias', 'lentes', 'collar', 'pulsera'],
  pantalon: ['jogger', 'joggers', 'jean', 'jeans', 'cargo', 'babucha'],
  remera: ['musculosa', 'remeron', 'tshirt'],
  campera: ['rompeviento', 'puffer', 'parka'],
  buzo: ['hoodie', 'canguro'],
};

/** Si la planilla no trae categoría, se adivina por las palabras del nombre ("Chomba Lacoste" → Chombas). */
export function guessCategory(categories: CategoryDef[], name: string): CategoryDef | undefined {
  const words = normName(name).split(' ').filter((w) => w.length > 2);
  for (const w of words) {
    const direct = categories.find((c) => sameWord(c.label, w) || sameWord(c.id, w));
    if (direct) return direct;
    for (const [cat, hints] of Object.entries(CATEGORY_HINTS)) {
      if (!hints.includes(w)) continue;
      const c = categories.find((x) => sameWord(x.label, cat) || sameWord(x.id, cat));
      if (c) return c;
    }
  }
  return undefined;
}

/** Distancia de edición (para sugerir la categoría más parecida). */
function distance(a: string, b: string) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}

const prefix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
};

/** La categoría con el nombre más parecido, si se parece bastante (para "¿quisiste decir…?"). */
export function suggestCategory(categories: CategoryDef[], v: string): CategoryDef | undefined {
  const n = normName(v);
  let best: { c: CategoryDef; d: number; score: number } | undefined;
  for (const c of categories) {
    // se comparan también las formas en singular ("bagys" ~ "baggies" vía "bagy" / "baggy")
    const mine = Array.from(stems(v));
    const theirs = [...Array.from(stems(c.label)), ...Array.from(stems(c.id))];
    const d = Math.min(...mine.flatMap((x) => theirs.map((y) => distance(x, y))));
    // empate: gana la que empieza igual ("bagys" → Baggies, no Boxys)
    const score = d - prefix(n, normName(c.label)) / 100;
    if (!best || score < best.score) best = { c, d, score };
  }
  return best && best.d <= Math.max(2, Math.floor(n.length / 3)) ? best.c : undefined;
}

/** Textos de la columna Categoría que no coinciden con ninguna categoría (sin repetir). */
export function unknownCategories(lines: ImportLine[], categories: CategoryDef[]): string[] {
  const seen = new Map<string, string>();
  for (const l of lines) if (l.category && !findCategory(categories, l.category) && !seen.has(normName(l.category))) seen.set(normName(l.category), l.category);
  return Array.from(seen.values());
}

/** Resuelve un talle de la planilla a una clave de stock del producto ("M" → "Talle|M", "Campera L" → "Campera|L"). */
function resolveKey(p: ProductLite, size: string): { key: string; size: string; added?: boolean } | null {
  for (const g of p.sizeGroups) {
    if (g.sizes.some((s) => s.toUpperCase() === size)) {
      const real = g.sizes.find((s) => s.toUpperCase() === size)!;
      return { key: stockKey(g.label, real), size: p.sizeGroups.length > 1 ? `${g.label} ${real}` : real };
    }
  }
  for (const g of p.sizeGroups) {
    const prefix = `${g.label.toUpperCase()} `;
    if (size.startsWith(prefix)) {
      const s = size.slice(prefix.length);
      const real = g.sizes.find((x) => x.toUpperCase() === s);
      if (real) return { key: stockKey(g.label, real), size };
    }
  }
  if (p.sizeGroups.length === 1) return { key: stockKey(p.sizeGroups[0].label, size), size, added: true };
  return null;
}

/** Combo por título o slug, sin importar mayúsculas ni tildes. Si dos se llaman igual, gana el que está visible. */
export function findCombo(promos: PromoDef[], v: string): PromoDef | undefined {
  const n = normName(v);
  const all = promos.filter((p) => normName(p.title) === n || normName(p.id) === n);
  return all.find((p) => p.visible) ?? all[0];
}

export function planImport(lines: ImportLine[], products: ProductLite[], categories: CategoryDef[], promos: PromoDef[], opts: ImportOptions): PlanItem[] {
  return lines.map((line) => {
    const label = line.variant ? `${line.name} - ${line.variant}` : line.name;
    const base = { row: line.row, label, line, changes: [] as PlanChange[] };
    const promo = line.combo ? findCombo(promos, line.combo) : undefined;
    if (line.combo && !promo) return { ...base, status: 'error', message: `No existe el combo "${line.combo}" (mirá los nombres en Secciones → Sector 2x1)` };
    const combo = promo && { id: promo.id, label: `${promo.qty} ${promo.title}` };
    const comboNote = promo && !promo.visible ? `⚠ El combo "${promo.title}" está oculto en la tienda` : undefined;
    const found = findProduct(products, line.name, line.variant);

    if (found === 'ambiguous') return { ...base, status: 'error', message: 'Hay más de un producto con ese nombre: agregá la columna Color' };

    if (!found) {
      if (!opts.create) return { ...base, status: 'error', message: 'No existe en la tienda (activá "crear productos nuevos")' };
      // 1) la de la planilla · 2) sin categoría: se adivina por el nombre · 3) la categoría por defecto · 4) se crea nueva
      const guessed = !line.category ? guessCategory(categories, line.name) : undefined;
      let cat = findCategory(categories, line.category, opts.categoryMap) ?? guessed ?? categories.find((c) => c.id === opts.defaultCategory);
      let newCategory: string | undefined;
      // categoría que no existe: se crea sola con la importación
      if (!cat && line.category && opts.createCategories !== false && slugify(line.category)) {
        newCategory = line.category.trim();
        cat = { id: slugify(newCategory), label: newCategory, visible: true, sizes: [] };
      }
      if (!cat)
        return {
          ...base,
          status: 'error',
          message: line.category
            ? `Categoría desconocida: "${line.category}" (elegí cuál es arriba, en "Categorías nuevas")`
            : 'No pudimos adivinar la categoría por el nombre: completá la columna Categoría o elegí una categoría por defecto',
        };
      const catNote = newCategory ? ` · crea la categoría "${newCategory}"` : guessed && cat === guessed ? ` · categoría ${guessed.label} (por el nombre)` : '';
      const extra = { newCategory, combo };
      const notes = `${catNote}${comboNote ? ` · ${comboNote}` : ''}`;
      const changes = line.sizes.map(([size, q]) => ({ key: stockKey('Talle', size), size, before: 0, after: q }));
      if (!line.price) {
        if (!opts.allowNoPrice) return { ...base, status: 'error', noPrice: true, message: 'Falta el precio' };
        return { ...base, status: 'create', noPrice: true, categoryId: cat.id, ...extra, changes, message: `Se crea OCULTA y sin precio: después entrá a la prenda y cargale el precio${notes}` };
      }
      return { ...base, status: 'create', categoryId: cat.id, ...extra, changes, message: `Se crea oculto hasta que le cargues fotos${notes}` };
    }

    const changes: PlanChange[] = [];
    const bad: string[] = [];
    for (const [size, q] of line.sizes) {
      const r = resolveKey(found, size);
      if (!r) { bad.push(size); continue; }
      const before = found.stock[r.key] ?? 0;
      const after = opts.mode === 'add' ? before + q : q;
      if (after !== before || r.added) changes.push({ key: r.key, size: r.size, before, after, added: r.added });
    }
    const price = line.price != null && line.price !== found.price ? { before: found.price, after: line.price } : undefined;
    const description = line.description != null && line.description !== (found.description ?? '');
    const details = line.details != null && line.details.join('\n') !== (found.details ?? []).join('\n');
    const text = description || details ? { description, details } : undefined;
    const newCombo = combo && combo.id !== found.promoId ? combo : undefined;
    const message = [bad.length ? `Talles que no existen en el producto: ${bad.join(', ')}` : '', comboNote ?? ''].filter(Boolean).join(' · ') || undefined;
    if (changes.length === 0 && !price && !text && !newCombo) return { ...base, status: bad.length ? 'error' : 'same', productId: found.id, message: message ?? 'Sin cambios' };
    return { ...base, status: 'update', productId: found.id, changes, price, combo: newCombo, text, message };
  });
}

/** Planilla modelo / exportación del stock actual (formato ancho, separado por ;). */
export function stockToCsv(products: Pick<DbProduct, 'name' | 'variant' | 'category' | 'price' | 'sizeGroups' | 'stock'>[], categories: CategoryDef[]) {
  const sizes: string[] = [];
  for (const p of products) for (const g of p.sizeGroups) for (const s of g.sizes) {
    const h = p.sizeGroups.length > 1 ? `${g.label} ${s}` : s;
    if (!sizes.includes(h)) sizes.push(h);
  }
  const esc = (v: string | number) => {
    const s = String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ['Producto', 'Color', 'Categoría', 'Precio', ...sizes];
  const rows = products.map((p) => {
    const cells: (string | number)[] = [p.name, p.variant, categories.find((c) => c.id === p.category)?.label ?? p.category, p.price];
    for (const h of sizes) {
      let v: number | '' = '';
      for (const g of p.sizeGroups) for (const s of g.sizes) {
        const hh = p.sizeGroups.length > 1 ? `${g.label} ${s}` : s;
        if (hh === h) v = p.stock[stockKey(g.label, s)] ?? 0;
      }
      cells.push(v);
    }
    return cells.map(esc).join(';');
  });
  return '﻿' + [head.join(';'), ...rows].join('\r\n');
}
