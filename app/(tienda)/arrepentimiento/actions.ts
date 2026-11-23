'use server';

import { revalidatePath } from 'next/cache';
import { publicClient } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';

export type ReturnFormState = { ok: boolean; message: string; code?: string };

const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? '').trim().slice(0, max);

export async function submitReturn(_prev: ReturnFormState, form: FormData): Promise<ReturnFormState> {
  if (clean(form.get('website'))) return { ok: true, message: 'Recibido' }; // trampa para bots
  if (!rateLimit('arrepentimiento', 5, 60 * 60 * 1000)) return { ok: false, message: 'Hiciste demasiadas solicitudes. Probá más tarde o escribinos por WhatsApp.' };

  // las validaciones (campos obligatorios, email, pedido o fecha) las hace la base y devuelve el mensaje
  const { data: code, error } = await publicClient().rpc('create_return', {
    p: {
      name: clean(form.get('name'), 120),
      email: clean(form.get('email'), 160),
      phone: clean(form.get('phone'), 40),
      dni: clean(form.get('dni'), 20),
      orderCode: clean(form.get('orderCode'), 20),
      purchaseDate: clean(form.get('purchaseDate'), 10),
      reason: clean(form.get('reason'), 1500),
    },
  });
  if (error) return { ok: false, message: error.message };

  revalidatePath('/panel', 'layout');
  return { ok: true, message: 'Solicitud recibida', code: code as string };
}
