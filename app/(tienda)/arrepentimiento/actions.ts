'use server';

import { revalidatePath } from 'next/cache';
import { mutateDb, newId, randomCode } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import type { ReturnRequest } from '@/lib/store-types';

export type ReturnFormState = { ok: boolean; message: string; code?: string };

const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? '').trim().slice(0, max);

export async function submitReturn(_prev: ReturnFormState, form: FormData): Promise<ReturnFormState> {
  if (clean(form.get('website'))) return { ok: true, message: 'Recibido' }; // trampa para bots
  if (!rateLimit('arrepentimiento', 5, 60 * 60 * 1000)) return { ok: false, message: 'Hiciste demasiadas solicitudes. Probá más tarde o escribinos por WhatsApp.' };

  const data = {
    name: clean(form.get('name'), 120),
    email: clean(form.get('email'), 160),
    phone: clean(form.get('phone'), 40),
    dni: clean(form.get('dni'), 20),
    orderCode: clean(form.get('orderCode'), 20).toUpperCase().replace(/^#/, ''),
    purchaseDate: clean(form.get('purchaseDate'), 10),
    reason: clean(form.get('reason'), 1500),
  };
  if (!data.name || !data.email || !data.phone || !data.dni) return { ok: false, message: 'Completá nombre, email, teléfono y DNI.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return { ok: false, message: 'Revisá el email.' };
  if (!data.orderCode && !data.purchaseDate) return { ok: false, message: 'Indicá el número de pedido o la fecha de compra.' };

  const code = randomCode(6);
  await mutateDb((db) => {
    const now = new Date().toISOString();
    const r: ReturnRequest = {
      id: newId(),
      code,
      createdAt: now,
      ...data,
      status: 'pendiente',
      internalNote: '',
      history: [{ at: now, text: 'Solicitud recibida desde la web' }],
    };
    db.returns.unshift(r);
  });
  revalidatePath('/panel', 'layout');
  return { ok: true, message: 'Solicitud recibida', code };
}
