// Ayudas para los tests: cargar TypeScript del sitio y levantar una base temporal con todas las migraciones.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require('typescript');
const cache = new Map();

/** Importa un archivo .ts del sitio, con lo que necesite de "@/…". */
export function loadTs(file) {
  if (cache.has(file)) return cache.get(file);
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(ROOT, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  cache.set(file, module.exports);
  const req = (id) => {
    if (id.startsWith('@/')) return loadTs(`${id.slice(2)}.ts`);
    if (id.startsWith('./')) return loadTs(path.posix.join(path.posix.dirname(file), `${id}.ts`));
    return require(id);
  };
  new Function('module', 'exports', 'require', outputText)(module, module.exports, req);
  return module.exports;
}

const migrations = path.join(ROOT, 'supabase', 'migrations');

/** Postgres en memoria con lo mínimo de Supabase. `before`: SQL para correr antes de una migración (datos como los de producción). */
export async function testDb(before = {}) {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage; create schema extensions;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
    create function extensions.gen_random_bytes(n int) returns bytea language sql as $$ select substring(decode(md5(random()::text) || md5(random()::text), 'hex') from 1 for n) $$;
    create function extensions.digest(t text, a text) returns bytea language sql as $$ select sha256(t::bytea) $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create publication supabase_realtime;`);
  for (const f of fs.readdirSync(migrations).sort()) {
    if (before[f]) await db.exec(before[f]);
    try {
      await db.exec(fs.readFileSync(path.join(migrations, f), 'utf8').replace(/create extension[^;]*;/g, ''));
    } catch (e) {
      throw new Error(`Falla la migración ${f}: ${e.message}`);
    }
  }
  return db;
}
