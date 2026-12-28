'use client';

/* eslint-disable @next/next/no-img-element */
import { storeUrl } from '@/lib/hosts';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logout } from '@/app/panel/actions';
import { cls } from './ui';

const NAV = [
  { href: '/panel', label: 'Resumen' },
  { href: '/panel/pedidos', label: 'Pedidos', badge: 'orders' },
  { href: '/panel/productos', label: 'Productos y stock' },
  { href: '/panel/productos/nuevo', label: 'Nuevo producto' },
  { href: '/panel/importar', label: 'Importar stock' },
  { href: '/panel/fotos', label: 'Fotos masivas', super: true },
  { href: '/panel/estudio', label: 'Fotos del estudio', super: true },
  { href: '/panel/lookbook', label: 'Lookbook', super: true },
  { href: '/panel/destacados', label: 'Destacados' },
  { href: '/panel/secciones', label: 'Secciones' },
  { href: '/panel/arrepentimientos', label: 'Arrepentimientos', badge: 'returns', super: true },
  { href: '/panel/configuracion', label: 'Configuración', super: true },
] as const;

function isActive(path: string, href: string) {
  if (href === '/panel') return path === '/panel';
  if (href === '/panel/productos') return path === '/panel/productos' || (/^\/panel\/productos\/[^/]+$/.test(path) && !path.endsWith('/nuevo'));
  return path === href || path.startsWith(`${href}/`);
}

export function Sidebar({ owner, counts, isSuper }: { owner: string; counts: { orders: number; returns: number }; isSuper: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  // el dueño solo ve sus secciones (y la numeración sigue corrida, sin huecos)
  const items = NAV.filter((item) => isSuper || !('super' in item));

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {items.map((item, i) => {
        const active = isActive(path, item.href);
        const n = 'badge' in item ? counts[item.badge] : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cls(
              'relative flex items-center gap-3 rounded-md px-3 py-2.5 font-grotesk text-[14px] uppercase tracking-[0.08em]',
              active ? 'bg-raised text-fg' : 'text-silver-400 hover:bg-raised/60 hover:text-fg',
            )}
          >
            {active && <span aria-hidden className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-chrome" />}
            <span className={cls('w-5 font-mono text-[10px]', active ? 'text-silver-300' : 'text-silver-700')}>{String(i + 1).padStart(2, '0')}</span>
            <span className="flex-1">{item.label}</span>
            {n > 0 && <span className="min-w-6 rounded-pill bg-chrome px-1.5 py-0.5 text-center font-mono text-[11px] font-medium text-void">{n}</span>}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="mt-auto space-y-3 border-t border-edge pt-6 font-grotesk text-[14px]">
      <a href={storeUrl()} target="_blank" rel="noopener noreferrer" className="block text-silver-200 hover:text-fg">
        Ver la tienda ↗
      </a>
      <p className="text-dim">{owner}</p>
      <form action={logout}>
        <button className="text-silver-400 underline decoration-silver-700 underline-offset-4 hover:text-fg">Cerrar sesión</button>
      </form>
    </div>
  );

  const brand = (
    <Link href="/panel" className="flex items-center gap-3">
      <img src="/brand/narel-mark.png" alt="" className="h-10 w-10 object-contain" />
      <span>
        <span className="text-chrome block font-display text-xl font-bold uppercase leading-none tracking-[0.06em]">Narel</span>
        <span className="mt-1 block font-grotesk text-micro uppercase text-dim">Panel del local</span>
      </span>
    </Link>
  );

  return (
    <>
      {/* escritorio */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-edge bg-void px-4 py-7 lg:flex">
        <div className="mb-8 px-2">{brand}</div>
        {nav}
        <div className="px-2">{footer}</div>
      </aside>

      {/* celular */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-edge bg-void px-4 py-3 lg:hidden">
        {brand}
        <button onClick={() => setOpen((v) => !v)} className="rounded-pill border border-silver-700 px-4 py-2 font-grotesk text-[11px] uppercase tracking-[0.14em] text-fg" aria-expanded={open}>
          {open ? 'Cerrar' : 'Menú'}
          {!open && counts.orders + counts.returns > 0 && <span className="ml-2 rounded-pill bg-chrome px-1.5 text-void">{counts.orders + counts.returns}</span>}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-[65px] z-40 flex flex-col overflow-y-auto bg-void px-4 pb-8 pt-4 lg:hidden">
          {nav}
          {footer}
        </div>
      )}
    </>
  );
}
