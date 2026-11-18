'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { btn } from './ui';

export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button onClick={() => start(() => router.refresh())} disabled={pending} className={btn.outline}>
      {pending ? 'Actualizando…' : 'Actualizar'}
    </button>
  );
}
