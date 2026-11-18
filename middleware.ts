import { NextResponse, type NextRequest } from 'next/server';
import { sessionFromRequest } from '@/lib/admin/auth';

/**
 * Protege el panel y su API: sin sesión → login (o 401 en la API).
 * También refresca la sesión de Supabase (cookies) en cada request del panel.
 * Que el usuario sea admin lo verifican requireAdmin() y la base (RLS).
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const { user, res } = await sessionFromRequest(req);
  if (pathname === '/panel/login' || user) return res();

  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = '/panel/login';
  url.search = pathname !== '/panel' ? `?next=${encodeURIComponent(pathname)}` : '';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/panel', '/panel/:path*', '/api/panel/:path*'] };
