// Optimiza las fotos de public/images y genera las vistas previas borrosas.
//
//   npm run images
//
// 1. Achica cada JPG a 1600 px de ancho como máximo (JPG progresivo, calidad 82).
//    Solo reemplaza el archivo si queda más liviano. Next.js después genera los tamaños
//    chicos (WebP/AVIF) a partir de este original: cuanto más liviano, más rápido.
// 2. Genera lib/blur-data.ts: una miniatura borrosa (~300 bytes) por foto, que se muestra
//    al instante mientras carga la foto real.
//
// Correrlo cada vez que se agregan fotos a public/images. Las fotos subidas desde el panel
// (Supabase Storage) no pasan por acá: usan el fondo de carga genérico.
import { readdirSync, statSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const DIR = 'public/images';
const MAX_WIDTH = 1600;
const blur = {};
let before = 0;
let after = 0;

for (const file of readdirSync(DIR).sort()) {
  if (!/\.(jpe?g|png|webp)$/i.test(file)) continue;
  const path = join(DIR, file);
  const size = statSync(path).size;
  before += size;

  if (/\.jpe?g$/i.test(file)) {
    const meta = await sharp(path).metadata();
    const buf = await sharp(path)
      .rotate()
      .resize({ width: Math.min(meta.width ?? MAX_WIDTH, MAX_WIDTH), withoutEnlargement: true })
      .jpeg({ quality: 82, progressive: true, mozjpeg: true })
      .toBuffer();
    if (buf.length < size * 0.95) {
      writeFileSync(`${path}.tmp`, buf);
      renameSync(`${path}.tmp`, path);
      console.log(`${file.padEnd(34)} ${kb(size)} → ${kb(buf.length)}  (${meta.width}px → ${Math.min(meta.width, MAX_WIDTH)}px)`);
      after += buf.length;
    } else {
      console.log(`${file.padEnd(34)} ${kb(size)}  (ya estaba optimizada)`);
      after += size;
    }
  } else {
    after += size;
  }

  const tiny = await sharp(path).resize(16, 16, { fit: 'inside' }).webp({ quality: 50 }).toBuffer();
  blur[`/images/${file}`] = `data:image/webp;base64,${tiny.toString('base64')}`;
}

writeFileSync(
  'lib/blur-data.ts',
  `// Generado por scripts/optimize-images.mjs (npm run images). No editar a mano.\n` +
    `// Miniatura borrosa de cada foto de public/images, para mostrar mientras carga.\n` +
    `export const BLUR_DATA: Record<string, string> = ${JSON.stringify(blur, null, 2)};\n`,
);

console.log(`\nTotal: ${kb(before)} → ${kb(after)}  ·  ${Object.keys(blur).length} vistas previas en lib/blur-data.ts`);

function kb(n) {
  return `${Math.round(n / 1024)} KB`.padStart(7);
}
