/** Reloj "Drop en proceso" de la home. Se guarda en store_settings.home_content.clock y se edita en el panel → Destacados. */
export type DropClockConfig = {
  enabled: boolean;
  title: string;
  /** Reemplaza al título cuando la cuenta llega a cero. */
  doneTitle: string;
  note: string;
  /** ISO. Momento en que abre el drop. */
  endsAt: string;
  /** Fotos del drop: aparecen detrás del cierre al scrollear. Vacío = no hay cierre. */
  photos: string[];
};

export const CLOCK_TITLE_MAX = 22;
export const CLOCK_NOTE_MAX = 140;
export const CLOCK_PHOTOS_MAX = 8;
/** El reloj muestra dos dígitos de días. */
export const CLOCK_MAX_DAYS = 99;

export const newDropClock = (now = Date.now()): DropClockConfig => ({
  enabled: false,
  title: 'Drop en proceso',
  doneTitle: 'Drop abierto',
  note: '',
  endsAt: fromLocalInput(toLocalInput(now + 7 * 864e5)),
  photos: [],
});

// Argentina no usa horario de verano: siempre UTC-3
const AR_OFFSET = 3 * 36e5;

/** Fecha → valor de <input type="datetime-local"> en hora argentina ('' si no es válida). */
export function toLocalInput(d: string | number) {
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? '' : new Date(t - AR_OFFSET).toISOString().slice(0, 16);
}
/** Valor de <input type="datetime-local"> (hora argentina) → ISO con huso. */
export const fromLocalInput = (v: string) => (v ? `${v}:00-03:00` : '');

/** Mensaje de error, o null si está todo bien. */
export function validateDropClock(c: DropClockConfig): string | null {
  if (!c.title.trim() || !c.doneTitle.trim()) return 'Completá los dos títulos del reloj';
  if (c.title.length > CLOCK_TITLE_MAX || c.doneTitle.length > CLOCK_TITLE_MAX) return `Los títulos del reloj llevan hasta ${CLOCK_TITLE_MAX} letras`;
  if (c.note.length > CLOCK_NOTE_MAX) return `La bajada lleva hasta ${CLOCK_NOTE_MAX} letras`;
  const end = Date.parse(c.endsAt);
  if (Number.isNaN(end)) return 'Completá la fecha de apertura';
  if (end - Date.now() > CLOCK_MAX_DAYS * 864e5) return `La apertura puede estar a ${CLOCK_MAX_DAYS} días como máximo`;
  if (c.photos.length > CLOCK_PHOTOS_MAX) return `El drop lleva hasta ${CLOCK_PHOTOS_MAX} fotos`;
  return null;
}
