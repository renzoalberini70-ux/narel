// ─────────────────────────────────────────────────────────────
// Datos del local para la sección "Ubicación" del inicio.
// Editar acá: dirección, horarios y foto. El mapa y el botón "Cómo llegar"
// se arman solos a partir de `mapsQuery`.
// ─────────────────────────────────────────────────────────────

export type OpeningHours = { days: string; time: string };

export const STORE_LOCATION = {
  // TODO: completar con la dirección real (calle y número). Vacío = muestra solo la ciudad.
  street: '',
  city: 'Santa Fe',
  province: 'Santa Fe',
  /** Lo que se busca en Google Maps. Con la dirección real queda el pin justo en el local. */
  mapsQuery: 'Santa Fe, Santa Fe, Argentina',
  // TODO: horarios de ejemplo, reemplazar por los reales.
  hours: [
    { days: 'Lunes a viernes', time: '9:30 – 13:00 · 17:00 – 21:00' },
    { days: 'Sábados', time: '9:30 – 13:30 · 17:30 – 21:00' },
    { days: 'Domingos', time: 'Cerrado' },
  ] as OpeningHours[],
  /** Foto de la fachada o el interior (ej: '/images/local.jpg'). Null = placeholder. */
  photo: null as string | null,
};

export const mapsEmbedUrl = (q: string) => `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=16&hl=es&output=embed`;
export const mapsDirectionsUrl = (q: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
