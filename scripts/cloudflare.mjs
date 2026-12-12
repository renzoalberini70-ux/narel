// Build / vista previa / publicación de la tienda en Cloudflare Workers (adaptador OpenNext).
//
//   npm run cf:preview   compila con .env.local (Supabase LOCAL) y la corre en la compu como en Cloudflare
//   npm run cf:deploy    compila con .env.cloudflare (Supabase de PRODUCCIÓN) y la publica en Cloudflare
//
// Por qué este script: Next.js mete NEXT_PUBLIC_* dentro del código al compilar, y .env.local (Supabase local)
// le gana a cualquier .env de producción. Acá se cargan los valores de producción en el entorno del proceso,
// que tiene prioridad sobre todos los .env, solo para el build de Cloudflare.
//
// Ojo: los dos comandos reescriben la carpeta .next. Después de un cf:deploy, para volver a usar
// la tienda local con `npx next start`, correr antes `npm run build`.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync } from 'node:fs';

const mode = process.argv[2];
if (!['preview', 'deploy'].includes(mode)) {
  console.error('Uso: node scripts/cloudflare.mjs preview|deploy');
  process.exit(1);
}

const env = { ...process.env };
if (mode === 'deploy') {
  const file = readFileSync('.env.cloudflare', 'utf8');
  for (const line of file.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
  if (!env.NEXT_PUBLIC_SUPABASE_URL?.includes('supabase.co')) {
    console.error('.env.cloudflare no tiene la URL de Supabase de producción');
    process.exit(1);
  }
  const wrangler = readFileSync('wrangler.jsonc', 'utf8');
  if (wrangler.includes('COMPLETAR_ID')) {
    console.error('Faltan los ids de KV / D1 en wrangler.jsonc (ver DEPLOY-CLOUDFLARE.md, paso 2)');
    process.exit(1);
  }
  console.log(`→ Supabase de producción: ${env.NEXT_PUBLIC_SUPABASE_URL}`);
}

const run = (args) => {
  const r = spawnSync('npx', ['opennextjs-cloudflare', ...args], { stdio: 'inherit', env, shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

run(['build']);

// Páginas prerenderizadas del build → static assets (las lee cloudflare/incremental-cache.ts cuando no
// están en KV). Así el deploy no escribe nada en KV: antes subía ~35 entradas por deploy.
if (existsSync('.open-next/cache')) {
  cpSync('.open-next/cache', '.open-next/assets/cdn-cgi/_next_cache', { recursive: true });
}

run([mode]);
