'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Trae los pedidos nuevos sin tocar nada: cada 30 s y al volver a la pestaña. No interrumpe si se está escribiendo. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
      if (document.visibilityState === 'visible' && !typing) router.refresh();
    };
    const t = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);
  return null;
}
