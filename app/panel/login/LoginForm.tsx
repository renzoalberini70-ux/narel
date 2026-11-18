'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { login } from '../actions';
import { btn, inputCls } from '@/components/panel/ui';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={`${btn.primary} w-full`}>
      {pending ? 'Entrando…' : 'Entrar'}
    </button>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useFormState(login, { error: '' });
  return (
    <form action={action} className="mt-10 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-mute">Contraseña</span>
        <input name="password" type="password" required autoFocus autoComplete="current-password" className={inputCls} />
      </label>
      {state.error && <p className="font-grotesk text-sm text-red-700">{state.error}</p>}
      <Submit />
    </form>
  );
}
