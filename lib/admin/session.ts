import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, isValidSession } from './auth';

/** Corta si no hay sesión del panel. Se usa en el layout y en cada acción del servidor. */
export async function requireAdmin() {
  const ok = await isValidSession(cookies().get(SESSION_COOKIE)?.value);
  if (!ok) redirect('/panel/login');
}
