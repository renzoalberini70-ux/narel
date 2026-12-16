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

/** Lee la primera hoja de un .xlsx y la devuelve como texto separado por tabs. */
export async function xlsxToTsv(buf: ArrayBuffer): Promise<string> {
  const files = zipEntries(buf);
  const get = async (name: string) => {
    const e = files.get(name);
    return e ? readEntry(buf, e) : null;
  };

  // textos compartidos (Excel guarda cada texto una sola vez)
  const sst = await get('xl/sharedStrings.xml');
  const strings = sst ? tags(xml(sst), 'si').map((si) => tags(si, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent ?? '').join('')) : [];

  // primera hoja según el libro (si no, sheet1)
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = await get('xl/workbook.xml');
  const rels = await get('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const first = tags(xml(wb), 'sheet')[0];
    const rid = first?.getAttribute('r:id') ?? first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const target = tags(xml(rels), 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  const sheet = await get(sheetPath);
  if (!sheet) throw new Error('No encontramos ninguna hoja en el Excel');

  const rows: string[][] = [];
  for (const row of tags(xml(sheet), 'row')) {
    const cells: string[] = [];
    let next = 0;
    for (const c of tags(row, 'c')) {
      const ref = c.getAttribute('r');
      const i = ref ? colIndex(ref) : next;
      next = i + 1;
      const t = c.getAttribute('t');
      const raw = tags(c, 'v')[0]?.textContent ?? '';
      let val: string;
      if (t === 's') val = strings[Number(raw)] ?? '';
      else if (t === 'inlineStr') val = tags(c, 't').map((x) => x.textContent ?? '').join('');
      else if (t === 'b') val = raw === '1' ? 'VERDADERO' : 'FALSO';
      else if (t === 'str' || t === 'e') val = raw;
      else val = raw ? cleanNumber(raw) : '';
      cells[i] = val.replace(/[\t\r\n]+/g, ' ').trim();
    }
    rows.push(Array.from(cells, (x) => x ?? ''));
  }
  // sin filas vacías al final ni columnas vacías a la derecha
  while (rows.length && rows[rows.length - 1].every((x) => !x)) rows.pop();
  return rows.map((r) => {
    const out = [...r];
    while (out.length && !out[out.length - 1]) out.pop();
    return out.join('\t');
  }).join('\n');
}
