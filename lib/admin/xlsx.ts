// ─────────────────────────────────────────────────────────────
// Lector mínimo de Excel (.xlsx) en el navegador, sin dependencias.
// Un .xlsx es un ZIP con XML adentro: se descomprime con DecompressionStream
// y se lee la primera hoja. Devuelve el texto separado por tabs (como si se
// hubieran copiado las celdas), así sigue por el mismo camino que el CSV.
// El formato viejo (.xls) no se puede leer así.
// ─────────────────────────────────────────────────────────────

type Entry = { name: string; method: number; compSize: number; offset: number };

function zipEntries(buf: ArrayBuffer): Map<string, Entry> {
  const v = new DataView(buf);
  // fin del directorio central: se busca desde el final (puede haber un comentario)
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('El archivo no es un Excel válido (.xlsx)');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = new Map<string, Entry>();
  for (let k = 0; k < count; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const compSize = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const offset = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    out.set(name, { name, method, compSize, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function readEntry(buf: ArrayBuffer, e: Entry): Promise<string> {
  const v = new DataView(buf);
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  const data = new Uint8Array(buf, start, e.compSize);
  if (e.method === 0) return new TextDecoder().decode(data);
  if (e.method !== 8) throw new Error('El Excel usa una compresión que no podemos leer: guardalo de nuevo o pasalo a CSV');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
const tags = (n: Document | Element, name: string) => Array.from(n.getElementsByTagNameNS('*', name));

/** "AB12" → índice de columna 27. */
function colIndex(ref: string): number {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '').toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Números de Excel sin colas de redondeo (37999.999999999993 → 38000). */
const cleanNumber = (s: string) => {
  const n = Number(s);
  return Number.isFinite(n) ? String(Math.round(n * 1e6) / 1e6) : s;
};

const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** Foto encontrada dentro del Excel. */
export type XlsxImage = { name: string; file: File };

export type XlsxResult = {
  /** Texto separado por tabs (como al copiar las celdas). */
  text: string;
  /** Fotos por fila, con la misma numeración que la vista previa (la fila 2 es la primera después de los títulos). */
  images: Map<number, XlsxImage[]>;
};

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };

/** "xl/worksheets/sheet1.xml" + "../media/a.png" → "xl/media/a.png" */
function resolvePath(from: string, target: string) {
  if (target.startsWith('/')) return target.slice(1);
  const parts = from.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}
const relsPath = (p: string) => p.replace(/([^/]+)$/, '_rels/$1.rels');

/** Lee la primera hoja de un .xlsx: el texto y las fotos (flotantes o "colocadas en la celda") de cada fila. */
export async function readXlsx(buf: ArrayBuffer): Promise<XlsxResult> {
  const files = zipEntries(buf);
  const get = async (name: string) => {
    const e = files.get(name);
    return e ? readEntry(buf, e) : null;
  };
  const getBlob = async (name: string): Promise<Blob | null> => {
    const e = files.get(name);
    if (!e) return null;
    const v = new DataView(buf);
    const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
    const data = new Uint8Array(buf, start, e.compSize);
    if (e.method === 0) return new Blob([data]);
    if (e.method !== 8) return null;
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  };
  const rels = async (path: string) => {
    const r = await get(relsPath(path));
    const map = new Map<string, string>();
    if (r) for (const el of tags(xml(r), 'Relationship')) map.set(el.getAttribute('Id') ?? '', resolvePath(path, el.getAttribute('Target') ?? ''));
    return map;
  };

  // textos compartidos (Excel guarda cada texto una sola vez)
  const sst = await get('xl/sharedStrings.xml');
  const strings = sst ? tags(xml(sst), 'si').map((si) => tags(si, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent ?? '').join('')) : [];

  // hojas en el orden del libro (si no hay libro, sheet1)
  const sheetPaths: string[] = [];
  const wb = await get('xl/workbook.xml');
  if (wb) {
    const wbRels = await rels('xl/workbook.xml');
    for (const sh of tags(xml(wb), 'sheet')) {
      const target = wbRels.get(sh.getAttribute('r:id') ?? sh.getAttributeNS(REL_NS, 'id') ?? '');
      if (target) sheetPaths.push(target);
    }
  }
  if (!sheetPaths.length) sheetPaths.push('xl/worksheets/sheet1.xml');

  // fotos "colocadas en la celda" (Excel nuevo): celda con vm → rich value → archivo
  const cellImage = await richValueImages(get, rels);

  const readSheet = async (sheetPath: string, sheet: Document): Promise<XlsxResult> => {
  const rows: { r: number; cells: string[] }[] = [];
  const imgRefs = new Map<number, string[]>(); // fila de la hoja (1 = primera) → rutas de fotos
  const addRef = (r: number, path: string) => imgRefs.set(r, [...(imgRefs.get(r) ?? []), path]);
  let lastR = 0;
  for (const row of tags(sheet, 'row')) {
    const r = Number(row.getAttribute('r')) || lastR + 1;
    lastR = r;
    const cells: string[] = [];
    let next = 0;
    for (const c of tags(row, 'c')) {
      const ref = c.getAttribute('r');
      const i = ref ? colIndex(ref) : next;
      next = i + 1;
      const vm = c.getAttribute('vm');
      if (vm && cellImage.has(Number(vm))) {
        addRef(r, cellImage.get(Number(vm))!);
        cells[i] = ''; // la celda de la foto no es texto (Excel guarda #VALUE!)
        continue;
      }
      const t = c.getAttribute('t');
      const raw = tags(c, 'v')[0]?.textContent ?? '';
      let val: string;
      if (t === 's') val = strings[Number(raw)] ?? '';
      else if (t === 'inlineStr') val = tags(c, 't').map((x) => x.textContent ?? '').join('');
      else if (t === 'b') val = raw === '1' ? 'VERDADERO' : 'FALSO';
      else if (t === 'str' || t === 'e') val = raw;
      else val = raw ? cleanNumber(raw) : '';
      // los renglones dentro de una celda (Alt+Enter) se conservan: las medidas van uno por renglón
      cells[i] = val.replace(/\r\n?/g, '\n').replace(/\t+/g, ' ').replace(/\n{2,}/g, '\n').trim();
    }
    rows.push({ r, cells: Array.from(cells, (x) => x ?? '') });
  }

  // fotos flotantes: dibujo de la hoja → ancla (fila donde empieza) → archivo
  const sheetRels = await rels(sheetPath);
  for (const d of tags(sheet, 'drawing')) {
    const dPath = sheetRels.get(d.getAttribute('r:id') ?? d.getAttributeNS(REL_NS, 'id') ?? '');
    const dXml = dPath && (await get(dPath));
    if (!dPath || !dXml) continue;
    const dRels = await rels(dPath);
    const doc = xml(dXml);
    for (const anchor of [...tags(doc, 'twoCellAnchor'), ...tags(doc, 'oneCellAnchor')]) {
      const from = tags(anchor, 'from')[0];
      const row0 = Number(from && tags(from, 'row')[0]?.textContent);
      for (const blip of tags(anchor, 'blip')) {
        const target = dRels.get(blip.getAttribute('r:embed') ?? blip.getAttributeNS(REL_NS, 'embed') ?? '');
        if (target && Number.isFinite(row0)) addRef(row0 + 1, target);
      }
    }
  }

  // misma numeración que parseTable/readLines: se saltean las filas vacías, la primera son los títulos
  const nonEmpty = rows.filter((x) => x.cells.some((c) => c !== '') || imgRefs.has(x.r));
  const textRows = nonEmpty.filter((x) => x.cells.some((c) => c !== ''));
  const rowNum = new Map(textRows.map((x, k) => [x.r, k + 1] as const));
  const images = new Map<number, XlsxImage[]>();
  let n = 0;
  for (const [r, paths] of imgRefs) {
    const num = rowNum.get(r);
    if (!num || num < 2) continue; // foto en una fila sin datos o en los títulos
    for (const path of paths) {
      const ext = path.split('.').pop()!.toLowerCase();
      if (!MIME[ext]) continue; // .emf / .wmf y otros formatos que el navegador no muestra
      const blob = await getBlob(path);
      if (!blob) continue;
      const name = `foto-${++n}.${ext}`;
      images.set(num, [...(images.get(num) ?? []), { name, file: new File([blob], name, { type: MIME[ext] }) }]);
    }
  }

  const text = textRows
    .map(({ cells }) => {
      const out = [...cells];
      while (out.length && !out[out.length - 1]) out.pop();
      // entre comillas si tiene renglones o comillas (así lo lee parseTable, igual que lo que se pega desde Excel)
      return out.map((c) => (/[\n"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join('\t');
    })
    .join('\n');
  return { text, images };
  };

  // la hoja con los datos: la primera que tenga la columna Producto / Prenda en sus primeras filas
  // (así una hoja de instrucciones al principio no molesta)
  let first: XlsxResult | null = null;
  for (const path of sheetPaths) {
    const x = await get(path);
    if (!x) continue;
    const res = await readSheet(path, xml(x));
    const top = res.text.split('\n').slice(0, 10).flatMap((l) => l.split('\t'));
    if (top.some((c) => NAME_HEADERS.includes(norm(c)))) return res;
    first ??= res;
  }
  if (!first) throw new Error('No encontramos ninguna hoja en el Excel');
  return first;
}

const NAME_HEADERS = ['producto', 'nombre', 'prenda', 'articulo', 'modelo', 'descripcion'];
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** vm de la celda (1, 2, …) → ruta de la foto, para las fotos "colocadas en la celda". */
async function richValueImages(
  get: (name: string) => Promise<string | null>,
  rels: (path: string) => Promise<Map<string, string>>,
): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const [meta, rv, rvStruct, rvRel] = await Promise.all([
    get('xl/metadata.xml'),
    get('xl/richData/rdrichvalue.xml'),
    get('xl/richData/rdrichvaluestructure.xml'),
    get('xl/richData/richValueRel.xml'),
  ]);
  if (!rv || !rvRel) return out;
  // archivos: índice de rel → ruta
  const relMap = await rels('xl/richData/richValueRel.xml');
  const relTargets = tags(xml(rvRel), 'rel').map((el) => relMap.get(el.getAttribute('r:id') ?? el.getAttributeNS(REL_NS, 'id') ?? ''));
  // en qué posición de cada estructura está el índice de la foto
  const keyPos = rvStruct
    ? tags(xml(rvStruct), 's').map((s) => tags(s, 'k').findIndex((k) => k.getAttribute('n') === '_rvRel:LocalImageIdentifier'))
    : [];
  const values = tags(xml(rv), 'rv').map((el) => {
    const pos = keyPos[Number(el.getAttribute('s') ?? 0)] ?? 0;
    const v = tags(el, 'v')[pos < 0 ? 0 : pos]?.textContent;
    return v != null ? relTargets[Number(v)] : undefined;
  });
  // vm (1-based) → valueMetadata → futureMetadata (rvb i) → rich value
  let vmToRv: (vm: number) => number = (vm) => vm - 1;
  let count = values.length;
  if (meta) {
    const doc = xml(meta);
    const fut = tags(doc, 'futureMetadata').find((f) => f.getAttribute('name') === 'XLRICHVALUE');
    const futIdx = fut ? tags(fut, 'bk').map((bk) => Number(tags(bk, 'rvb')[0]?.getAttribute('i') ?? -1)) : [];
    const vmBk = tags(tags(doc, 'valueMetadata')[0] ?? doc.documentElement, 'bk').map((bk) => Number(tags(bk, 'rc')[0]?.getAttribute('v') ?? -1));
    if (vmBk.length && futIdx.length) {
      vmToRv = (vm) => futIdx[vmBk[vm - 1]] ?? -1;
      count = vmBk.length;
    }
  }
  for (let vm = 1; vm <= count; vm++) {
    const path = values[vmToRv(vm)];
    if (path) out.set(vm, path);
  }
  return out;
}
