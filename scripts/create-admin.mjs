// Crea (o actualiza) un usuario admin del panel.
//
//   Local:   npm run db:admin -- mail@narel.com UnaClaveLarga "Nombre"
//            (toma URL y secret key de `supabase status`)
//   Remoto:  SUPABASE_URL=https://xxx.supabase.co SUPABASE_SECRET_KEY=sb_secret_xxx \
//            npm run db:admin -- mail@narel.com UnaClaveLarga "Nombre"
//
// La secret key solo se usa acá, en tu máquina. Nunca va al front ni a .env.local con NEXT_PUBLIC_.
import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const [email, password, name] = process.argv.slice(2);
if (!email || !password) {
  console.error('Uso: npm run db:admin -- <email> <contraseña> ["Nombre"]');
  process.exit(1);
}
if (password.length < 8) {
  console.error('La contraseña tiene que tener al menos 8 caracteres.');
  process.exit(1);
}

let url = process.env.SUPABASE_URL;
let key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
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
  .update({ role: 'admin', active: true, ...(name ? { name } : {}) })
  .eq('id', user.id);
if (error) throw error;

console.log(`✔ ${email} es admin en ${url}`);
