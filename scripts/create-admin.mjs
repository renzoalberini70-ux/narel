// Crea (o actualiza) un usuario admin del panel.
//
//   Local:   npm run db:admin -- mail@narel.com UnaClaveLarga "Nombre"
//   Superadmin (ve todo el panel, invisible para el dueño): agregar --super
//            npm run db:admin -- --super mail@narel.com UnaClaveLarga "Nombre"
//            (toma URL y secret key de `supabase status`)
//   Remoto:  npm run db:admin:remote -- mail@narel.com "Nombre"
//            (usa el proyecto vinculado con `supabase link`; la contraseña se escribe
//             oculta en la terminal, no queda en pantalla ni en el historial)
//
// La secret key solo se usa acá, en tu máquina, y no se muestra. Nunca va al front ni al repo.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const args = process.argv.slice(2);
const remote = args.includes('--remote');
const asSuper = args.includes('--super');
for (const flag of ['--remote', '--super']) {
  const i = args.indexOf(flag);
  if (i >= 0) args.splice(i, 1);
}

const [email, ...rest] = args;
let password = remote ? undefined : rest.shift();
const name = rest.join(' ').trim() || undefined;

if (!email || (!remote && !password)) {
  console.error('Uso local:  npm run db:admin -- <email> <contraseña> ["Nombre"]');
  console.error('Uso remoto: npm run db:admin:remote -- <email> ["Nombre"]');
  process.exit(1);
}

/** Lee una contraseña sin mostrarla (se ven asteriscos). */
function askHidden(question) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    let value = '';
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (ch) => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.off('data', onData);
        stdout.write('\n');
        resolve(value);
      } else if (ch === '\u0003') {
        stdout.write('\n');
        process.exit(1);
      } else if (ch === '\u007f' || ch === '\b') {
        if (value.length) {
          value = value.slice(0, -1);
          stdout.write('\b \b');
        }
      } else {
        value += ch;
        stdout.write('*'.repeat(ch.length));
      }
    };
    stdin.on('data', onData);
  });
}

let url = process.env.SUPABASE_URL;
let key = process.env.SUPABASE_SECRET_KEY;

if (remote && (!url || !key)) {
  // proyecto vinculado: URL y secret key por la CLI (con tu login de `supabase login`)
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
  // local: leer de `supabase status`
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

if (!password) {
  password = await askHidden(`Contraseña para ${email} (mínimo 8 caracteres): `);
  const again = await askHidden('Repetila: ');
  if (password !== again) {
    console.error('Las contraseñas no coinciden.');
    process.exit(1);
  }
}
if (password.length < 8) {
  console.error('La contraseña tiene que tener al menos 8 caracteres.');
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser(mail) {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === mail.toLowerCase());
    if (hit || data.users.length < 200) return hit;
  }
}

let user = await findUser(email);
if (user) {
  const { error } = await supabase.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  if (error) throw error;
  console.log(`Usuario existente: ${email} (contraseña actualizada)`);
} else {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: name ? { name } : {},
  });
  if (error) throw error;
  user = data.user;
  console.log(`Usuario creado: ${email}`);
}

const { error } = await supabase
  .from('profiles')
  // sin --super no se toca is_super: volver a correrlo para cambiar la clave no le saca el nivel a nadie
  .update({ role: 'admin', active: true, ...(asSuper ? { is_super: true } : {}), ...(name ? { name } : {}) })
  .eq('id', user.id);
if (error) throw new Error(`No se pudo dar el rol admin: ${error.message}. ¿Ya se aplicaron las migraciones en ese proyecto?`);

console.log(`✔ ${email} es ${asSuper ? "superadmin" : "admin"} en ${url}`);
