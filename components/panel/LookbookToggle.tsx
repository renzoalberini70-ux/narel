'use client';

import { setLookbookEnabled } from '@/app/panel/actions';
import { Toggle, useAction } from './client';
import { cls } from './ui';

/** Interruptor del lookbook de la home (panel → Lookbook). */
export function LookbookToggle({ on, count }: { on: boolean; count: number }) {
  const { pending, exec } = useAction();
  return (
    <div className={cls('mb-8 flex max-w-6xl items-center gap-4 rounded-lg border border-edge bg-surface px-5 py-4', !on && 'bg-canvas/60')}>
      <div className="min-w-0 flex-1">
        <p className="font-grotesk text-[16px] font-semibold">{on ? 'Visible en la tienda' : 'Oculto en la tienda'}</p>
        <p className="font-grotesk text-[13px] text-dim">
          {on && count === 0
            ? 'Está prendido pero no tiene fotos: no se ve hasta que subas alguna.'
            : 'Apagado, el lookbook desaparece del inicio y del menú.'}
        </p>
      </div>
      <Toggle checked={on} disabled={pending} label="Mostrar el lookbook" onChange={(v) => exec(() => setLookbookEnabled(v), v ? 'Lookbook visible' : 'Lookbook oculto')} />
    </div>
  );
}
