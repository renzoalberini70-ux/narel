'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Pausa todas las animaciones CSS en loop (marquees, brillos, logo 3D, halos)
 * de las secciones que no están en pantalla. Un solo IntersectionObserver para todo el sitio.
 */
export function OffscreenPauser() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('offscreen', !e.isIntersecting)),
      { rootMargin: '150px 0px' },
    );
    const targets = document.querySelectorAll('main section, footer');
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, [pathname]);

  return null;
}
