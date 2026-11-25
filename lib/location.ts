// ─────────────────────────────────────────────────────────────
// Datos del local para la sección "Ubicación" del inicio.
// Editar acá: dirección, horarios y foto. El mapa y el botón "Cómo llegar"
// se arman solos a partir de `mapsQuery`.
// ─────────────────────────────────────────────────────────────

export type OpeningHours = { days: string; time: string };

export const STORE_LOCATION = {
  street: 'San Martín 2029',
  city: 'Santa Fe',
  province: 'Santa Fe',
  /** Lo que se busca en Google Maps. Con la dirección real queda el pin justo en el local. */
  mapsQuery: 'San Martín 2029, Santa Fe, Argentina',
  // Horarios confirmados por el local (checklist, nov 2026).
  hours: [
    { days: 'Lunes a miércoles', time: '10:00 – 13:00 · 16:30 – 20:30' },
    { days: 'Jueves a sábado', time: '10:00 – 20:30 · Corrido' },
    { days: 'Domingos', time: 'Cerrado' },
  ] as OpeningHours[],
  /** Foto de la fachada o el interior (ej: '/images/local.jpg'). Null = placeholder. */
  photo: '/images/local-fachada.jpg' as string | null,
};

export const mapsEmbedUrl = (q: string) => `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=16&hl=es&output=embed`;
export const mapsDirectionsUrl = (q: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
