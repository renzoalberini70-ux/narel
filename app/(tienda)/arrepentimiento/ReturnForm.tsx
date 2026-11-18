'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { submitReturn, type ReturnFormState } from './actions';

const input =
  'w-full rounded-sm border border-silver-800 bg-carbon px-4 py-3 font-grotesk text-sm text-bone placeholder:text-silver-600 focus:border-silver-400 focus:outline-none';
const label = 'mb-1.5 block font-grotesk text-micro uppercase text-silver-400';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="w-full rounded-pill bg-bone py-4 font-grotesk text-label font-bold uppercase text-void disabled:opacity-60">
      {pending ? 'Enviando…' : 'Enviar solicitud'}
    </button>
  );
}

export function ReturnForm() {
  const [state, action] = useFormState<ReturnFormState, FormData>(submitReturn, { ok: false, message: '' });

  if (state.ok && state.code) {
    return (
      <div className="mt-10 rounded-sm border border-silver-600 bg-carbon p-6">
        <p className="font-grotesk text-micro uppercase text-silver-400">Solicitud recibida</p>
        <p className="text-chrome mt-2 font-sync text-4xl font-bold">#{state.code}</p>
        <p className="mt-4 font-grotesk text-sm text-silver-300">
          Guardá este código. Te vamos a escribir dentro de las próximas 48 hs hábiles para coordinar la devolución.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="mt-10 space-y-5">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="name">Nombre y apellido *</label>
          <input id="name" name="name" required className={input} autoComplete="name" />
        </div>
        <div>
          <label className={label} htmlFor="email">Email *</label>
          <input id="email" name="email" type="email" required className={input} autoComplete="email" />
        </div>
        <div>
          <label className={label} htmlFor="phone">Teléfono / WhatsApp *</label>
          <input id="phone" name="phone" required className={input} autoComplete="tel" />
        </div>
        <div>
          <label className={label} htmlFor="dni">DNI *</label>
          <input id="dni" name="dni" required inputMode="numeric" className={input} />
        </div>
        <div>
          <label className={label} htmlFor="orderCode">N° de pedido</label>
          <input id="orderCode" name="orderCode" placeholder="Ej: ATQPCM3V" className={`${input} uppercase`} />
        </div>
        <div>
          <label className={label} htmlFor="purchaseDate">Fecha de compra</label>
          <input id="purchaseDate" name="purchaseDate" type="date" className={`${input} [color-scheme:dark]`} />
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="reason">Comentario (opcional)</label>
          <textarea id="reason" name="reason" rows={4} className={input} />
        </div>
      </div>
      {state.message && !state.ok && <p className="font-grotesk text-sm text-bone">⚠ {state.message}</p>}
      <Submit />
    </form>
  );
}
