import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/**
 * ¿Hay un admin activo logueado? Devuelve el cliente con su sesión, o null.
 * `isSuper`: superadmin (desarrolladores). El dueño nunca ve que existen.
 */
export async function getAdmin() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: isAdmin }, { data: isSuper }] = await Promise.all([supabase.rpc('is_admin'), supabase.rpc('is_superadmin')]);
  if (!isAdmin) return null;
  return { supabase, user, isSuper: !!isSuper };
}

/** Corta si no hay un admin logueado. Se usa en el layout y en cada acción del servidor. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect('/panel/login');
  return admin;
}

/**
 * Secciones solo para superadmins. Al dueño le responde "no encontrado",
 * como si la sección no existiera.
 */
export async function requireSuperadmin() {
  const admin = await requireAdmin();
  if (!admin.isSuper) notFound();
  return admin;
}
