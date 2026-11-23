import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/** ¿Hay un admin activo logueado? Devuelve el cliente con su sesión, o null. */
export async function getAdmin() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (!isAdmin) return null;
  return { supabase, user };
}

/** Corta si no hay un admin logueado. Se usa en el layout y en cada acción del servidor. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect('/panel/login');
  return admin;
}
