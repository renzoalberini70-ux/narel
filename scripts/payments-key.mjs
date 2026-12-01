// Genera la clave PAYMENTS_KEY con la que el servidor confirma pagos en la base
// (la base guarda solo su hash; sin esta clave nadie puede marcar un pedido como pagado).
//
//   Local:   npm run pay:key            → la registra en Supabase local y la escribe en .env.local
//   Remoto:  npm run pay:key -- --remote → la registra en el proyecto vinculado y la muestra
//            para cargarla en las variables de entorno del hosting (PAYMENTS_KEY).
//
// Volver a correrlo genera una clave nueva e invalida la anterior.
import { execSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const remote = process.argv.includes('--remote');
let url = process.env.SUPABASE_URL;
let key = process.env.SUPABASE_SECRET_KEY;

if (remote && (!url || !key)) {
  let ref;
  try {
    ref = readFileSync('supabase/.temp/project-ref', 'utf8').trim();
  } catch {
    console.error('No hay proyecto vinculado. Corré primero: npx supabase link --project-ref <ref>');
    process.exit(1);
  }
  const out = execSync(`npx supabase projects api-keys --remote=${ref} --reveal --output-format json`, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const keys = JSON.parse(out.slice(out.indexOf('{'))).keys ?? [];
  url = `https://${ref}.supabase.co`;
  key = keys.find((k) => k.type === 'secret')?.api_key;
  if (!key || key.includes('·')) {
    console.error('No pude leer la secret key del proyecto. ¿Hiciste npx supabase login con la cuenta del proyecto?');
    process.exit(1);
  }
} else if (!url || !key) {
  const env = Object.fromEntries(
    execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split(/\r?\n/)
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
  url = env.API_URL;
  key = env.SECRET_KEY || env.SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('No encontré Supabase local. ¿Corriste npm run db:start? (o pasá SUPABASE_URL y SUPABASE_SECRET_KEY)');
    process.exit(1);
  }
}

const paymentsKey = randomBytes(36).toString('base64url');
const hash = createHash('sha256').update(paymentsKey).digest('hex');

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { error } = await supabase.from('payment_gateway_keys').upsert({ id: true, key_hash: hash, updated_at: new Date().toISOString() });
if (error) {
  console.error('No se pudo guardar la clave:', error.message, '\n¿Aplicaste las migraciones? (npx supabase migration up / npm run db:push)');
  process.exit(1);
}

if (remote) {
  console.log('Clave registrada en el proyecto remoto. Cargá esta variable en el hosting (y no la compartas):\n');
  console.log(`PAYMENTS_KEY=${paymentsKey}\n`);
} else {
  const file = '.env.local';
  const line = `PAYMENTS_KEY=${paymentsKey}`;
  let text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  text = /^PAYMENTS_KEY=.*$/m.test(text) ? text.replace(/^PAYMENTS_KEY=.*$/m, line) : `${text.replace(/\s*$/, '')}\n${line}\n`;
  writeFileSync(file, text);
  console.log('Clave registrada en Supabase local y guardada en .env.local (PAYMENTS_KEY). Reiniciá el servidor.');
}
