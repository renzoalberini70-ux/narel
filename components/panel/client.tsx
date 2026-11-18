'use client';

// Piezas del panel que necesitan estado (cliente).
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, useTransition } from 'react';
import { cls } from './ui';

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cls('relative inline-flex h-7 w-12 shrink-0 items-center rounded-full disabled:opacity-50', checked ? 'bg-emerald-800' : 'bg-line')}
    >
      <span className={cls('absolute h-5 w-5 rounded-full bg-white shadow', checked ? 'left-6' : 'left-1')} />
    </button>
  );
}

// ── avisos ──────────────────────────────────────────────────
type Toast = { id: number; text: string; bad?: boolean };
const ToastCtx = createContext<(text: string, bad?: boolean) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, bad }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), bad ? 7000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex max-w-sm flex-col gap-2" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={cls('pointer-events-auto px-4 py-3 font-grotesk text-sm shadow-lg', t.bad ? 'bg-red-700 text-white' : 'bg-coal text-paper')}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

type Result = { ok: true } | { ok: false; error: string };

/**
 * Ejecuta una acción del servidor con estado de carga y aviso.
 * Devuelve el resultado para que el que llama pueda seguir (ej: redirigir).
 */
export function useAction() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const exec = useCallback(
    <R extends Result>(fn: () => Promise<R>, okText?: string) =>
      new Promise<R | null>((resolve) => {
        start(async () => {
          try {
            const r = await fn();
            if (!r.ok) toast(r.error, true);
            else if (okText) toast(okText);
            router.refresh();
            resolve(r);
          } catch (e) {
            toast((e as Error).message || 'No se pudo guardar', true);
            resolve(null);
          }
        });
      }),
    [toast, router],
  );
  return { pending, exec };
}

/** Avisa antes de salir si hay cambios sin guardar. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const fn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', fn);
    return () => window.removeEventListener('beforeunload', fn);
  }, [dirty]);
}
