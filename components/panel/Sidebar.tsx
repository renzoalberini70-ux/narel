'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logout } from '@/app/panel/actions';
import { cls } from './ui';

const NAV = [
  { href: '/panel', label: 'Resumen' },
  { href: '/panel/pedidos', label: 'Pedidos', badge: 'orders' },
  { href: '/panel/productos', label: 'Productos y stock' },
  { href: '/panel/productos/nuevo', label: '+ Nuevo producto' },
  { href: '/panel/importar', label: 'Importar stock' },
  { href: '/panel/fotos', label: 'Fotos masivas' },
  { href: '/panel/secciones', label: 'Secciones' },
  { href: '/panel/arrepentimientos', label: 'Arrepentimientos', badge: 'returns' },
  { href: '/panel/configuracion', label: 'Configuración' },
] as const;

function isActive(path: string, href: string) {
  if (href === '/panel') return path === '/panel';
  if (href === '/panel/productos') return path === '/panel/productos' || (/^\/panel\/productos\/[^/]+$/.test(path) && !path.endsWith('/nuevo'));
  return path === href || path.startsWith(`${href}/`);
}

export function Sidebar({ owner, counts }: { owner: string; counts: { orders: number; returns: number } }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = isActive(path, item.href);
        const n = 'badge' in item ? counts[item.badge] : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cls(
              'flex items-center justify-between px-3 py-2.5 font-grotesk text-[15px] font-semibold',
              active ? 'bg-paper text-coal' : 'text-paper hover:bg-white/10',
            )}
          >
            {item.label}
            {n > 0 && (
              <span className={cls('min-w-6 px-1.5 py-0.5 text-center font-mono text-[11px]', active ? 'bg-coal text-paper' : 'bg-amber-300 text-coal')}>{n}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="mt-auto space-y-3 pt-10 font-grotesk text-[15px]">
      <a href="/" target="_blank" rel="noopener noreferrer" className="block text-paper hover:underline">
        Ver la tienda ↗
      </a>
      <p className="text-paper/55">Dueño {owner}</p>
      <form action={logout}>
        <button className="text-paper underline decoration-paper/40 underline-offset-4 hover:decoration-paper">Cerrar sesión</button>
      </form>
    </div>
  );

  const brand = (
    <Link href="/panel" className="block">
      <span className="block font-display text-3xl uppercase leading-none tracking-tight text-paper">Narel</span>
      <span className="mt-1 block font-mono text-[11px] uppercase tracking-[0.22em] text-paper/60">Panel del local</span>
    </Link>
  );

  return (
    <>
      {/* escritorio */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-coal px-5 py-8 lg:flex">
        <div className="mb-8">{brand}</div>
        {nav}
        {footer}
      </aside>

      {/* celular */}
      <div className="sticky top-0 z-40 flex items-center justify-between bg-coal px-4 py-3 lg:hidden">
        {brand}
        <button onClick={() => setOpen((v) => !v)} className="border border-paper/30 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-paper" aria-expanded={open}>
          {open ? 'Cerrar' : 'Menú'}
          {!open && counts.orders + counts.returns > 0 && <span className="ml-2 bg-amber-300 px-1.5 text-coal">{counts.orders + counts.returns}</span>}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-[62px] z-40 flex flex-col overflow-y-auto bg-coal px-4 pb-8 pt-4 lg:hidden">
          {nav}
          {footer}
        </div>
      )}
    </>
  );
}
