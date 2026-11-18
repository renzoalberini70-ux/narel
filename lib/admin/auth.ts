// Sesión del panel: usuarios de Supabase Auth (uno por persona).
// Para entrar hace falta un usuario con rol 'admin' en public.profiles:
//   npm run db:admin -- mail@narel.com UnaClaveLarga "Nombre"   (ver supabase/README.md)
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/lib/supabase/env';
import type { Database } from '@/lib/supabase/types';

/**
 * Para el middleware: refresca la sesión (cookies) y devuelve el usuario logueado, si hay.
 * El rol admin se verifica después, en requireAdmin() y en la base (RLS).
 */
export async function sessionFromRequest(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        cookiesToSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { user, res: () => res };
}
