import { NextResponse, type NextRequest } from 'next/server';
import { sessionFromRequest } from '@/lib/admin/auth';
import { PANEL_HOST, PANEL_URL, SITE_HOST, SITE_URL } from '@/lib/hosts';

const isPanelPath = (p: string) => p === '/panel' || p.startsWith('/panel/') || p.startsWith('/api/panel/');

/**
 * 1) Subdominio del panel (si NEXT_PUBLIC_PANEL_URL está configurado):
 *    - tienda (narelocal.com.ar y www) /panel/... → panel.narelocal.com.ar/panel/...
 *    - panel.narelocal.com.ar/ → /panel ; cualquier página de la tienda → al dominio de la tienda
 *    En otros hosts (local, workers.dev) no cambia nada.
 * 2) Protege el panel y su API: sin sesión → login (o 401 en la API).
 *    También refresca la sesión de Supabase (cookies). Que sea admin lo verifican requireAdmin() y la base (RLS).
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const host = (req.headers.get('host') ?? '').toLowerCase();

  if (PANEL_HOST && SITE_HOST) {
    const onStore = host === SITE_HOST || host === `www.${SITE_HOST}`;
    if (onStore && isPanelPath(pathname)) return NextResponse.redirect(`${PANEL_URL}${pathname}${search}`, 308);
    if (host === PANEL_HOST) {
      if (pathname === '/') return NextResponse.redirect(`${PANEL_URL}/panel`, 307);
      if (!isPanelPath(pathname)) return NextResponse.redirect(`${SITE_URL}${pathname}${search}`, 307);
    }
  }

  if (!isPanelPath(pathname)) return NextResponse.next();

  const { user, res } = await sessionFromRequest(req);
  if (pathname === '/panel/login' || user) return res();

  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = '/panel/login';
  url.search = pathname !== '/panel' ? `?next=${encodeURIComponent(pathname)}` : '';
  return NextResponse.redirect(url);
}

// todo menos archivos estáticos (/_next, imágenes, fuentes, favicon…)
export const config = { matcher: ['/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)'] };
