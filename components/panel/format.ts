// Formatos del panel (fechas en hora argentina, plata, WhatsApp).
import { formatARS } from '@/lib/catalog';

export const money = (n: number) => formatARS(n).replace('$', '$ ');

const dt = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});
const d = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric' });

export const fmtDateTime = (iso: string) => dt.format(new Date(iso));
export const fmtDate = (iso: string) => d.format(new Date(iso));

/** Fecha de hoy en Argentina como YYYY-MM-DD (para inputs type=date). */
export const todayAR = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());

export const isoToInputDate = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(iso));

/** Normaliza un teléfono argentino a formato wa.me (549 + área + número). */
export function waNumber(phone: string) {
  let n = phone.replace(/\D/g, '');
  if (!n) return '';
  if (n.startsWith('00')) n = n.slice(2);
  if (n.startsWith('54')) {
    n = n.slice(2);
    if (!n.startsWith('9')) n = `9${n}`;
    return `54${n}`;
  }
  if (n.startsWith('0')) n = n.slice(1);
  n = n.replace(/^(\d{2,4})15/, '$1');
  return `549${n}`;
}

export const waTo = (phone: string, text = '') => {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}` : '';
};
