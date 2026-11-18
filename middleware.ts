import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, isValidSession } from '@/lib/admin/auth';

/** Protege el panel y su API: sin sesión válida → login (o 401 en la API). */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/panel/login') return NextResponse.next();

  const ok = await isValidSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = '/panel/login';
  url.search = pathname !== '/panel' ? `?next=${encodeURIComponent(pathname)}` : '';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/panel', '/panel/:path*', '/api/panel/:path*'] };
