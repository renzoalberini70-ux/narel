// ─────────────────────────────────────────────────────────────
// Book de fotos del local: estudio (tatuajes y piercings) y barbería.
// Datos fijos (textos, contactos) + lectura de las fotos que se suben desde el panel.
// ─────────────────────────────────────────────────────────────
import {
  BARBER_INSTAGRAM_HANDLE,
  BARBER_INSTAGRAM_URL,
  BARBER_WHATSAPP,
  BARBER_WHATSAPP_DISPLAY,
  TATTOO_INSTAGRAM_HANDLE,
  TATTOO_INSTAGRAM_URL,
  TATTOO_WHATSAPP,
  TATTOO_WHATSAPP_DISPLAY,
} from './catalog';

/** Precio del piercing (lo confirmó el local, dic 2026). */
export const PIERCING_PRICE = 'Piercing: $25.000 la perforación + aro';
export const PIERCING_PRICE_NOTE = 'Incluye solo la colocación y la joyería. El líquido de cuidado se cobra aparte.';

/** Precio del corte de pelo (lo confirmó el local, dic 2026). */
export const BARBER_PRICE = 'Corte de pelo: desde $9.000 hasta $15.000';

export type StudioSection = 'estudio' | 'barberia';
export const STUDIO_SECTIONS: StudioSection[] = ['estudio', 'barberia'];
export const isStudioSection = (v: unknown): v is StudioSection => v === 'estudio' || v === 'barberia';

/** Secciones de la tabla de fotos: los books del local + el lookbook de la home. */
export type PhotoSection = StudioSection | 'lookbook';
export const isPhotoSection = (v: unknown): v is PhotoSection => isStudioSection(v) || v === 'lookbook';

export type StudioPhoto = { id: string; url: string; alt: string };
export type StudioPhotos = Record<PhotoSection, StudioPhoto[]>;

export type StudioInfo = {
  /** Ruta de la página del book. */
  href: string;
  /** Nombre en el panel. */
  panelLabel: string;
  kicker: string;
  title: string;
  text: string;
  igUrl: string;
  igHandle: string;
  wa: string;
  waDisplay: string;
  waText: string;
  /** Precio destacado debajo del texto (opcional). */
  price?: { label: string; note?: string };
};

export const STUDIO_INFO: Record<StudioSection, StudioInfo> = {
  estudio: {
    href: '/estudio',
    panelLabel: 'Tatuajes y piercings',
    kicker: 'Estudio · Maldito Duende',
    title: 'Tatuajes & Piercings',
    text: 'Realismo, black & grey, lettering y color: diseños propios o a pedido, traenos tu idea y la armamos juntos. Piercings con material esterilizado y joyería de acero quirúrgico y titanio: hélix, lóbulo, septum, labret, ombligo y más. Sesiones con turno previo.',
    igUrl: TATTOO_INSTAGRAM_URL,
    igHandle: TATTOO_INSTAGRAM_HANDLE,
    wa: TATTOO_WHATSAPP,
    waDisplay: TATTOO_WHATSAPP_DISPLAY,
    waText: '¡Hola! Quiero pedir un turno en el estudio (tatuaje / piercing).',
    price: { label: PIERCING_PRICE, note: PIERCING_PRICE_NOTE },
  },
  barberia: {
    href: '/barberia',
    panelLabel: 'Barbería',
    kicker: 'Barbería · Peluquería',
    title: 'Narel Barber',
    text: 'Cortes, fades, diseños y barba. Atendemos con turno en el mismo local.',
    igUrl: BARBER_INSTAGRAM_URL,
    igHandle: BARBER_INSTAGRAM_HANDLE,
    wa: BARBER_WHATSAPP,
    waDisplay: BARBER_WHATSAPP_DISPLAY,
    waText: '¡Hola! Quiero pedir un turno en la barbería.',
    price: { label: BARBER_PRICE },
  },
};

/** Fotos que trae la web de fábrica: se muestran si la base todavía no tiene la tabla. */
export const STUDIO_FALLBACK: StudioPhotos = {
  estudio: [
    { id: 'f1', url: '/studio/tattoo-san-miguel.jpg', alt: 'Tatuaje de San Miguel Arcángel en el brazo' },
    { id: 'f2', url: '/studio/tattoo-cuello-angel.jpg', alt: 'Tatuaje en el cuello: ángel rezando con lettering One Life One Chance' },
    { id: 'f3', url: '/studio/tattoo-dragon.jpg', alt: 'Tatuaje de dragón en negro y rojo en el antebrazo' },
    { id: 'f4', url: '/studio/piercing-septum-labios.jpg', alt: 'Piercings de septum y labios con spikes' },
    { id: 'f5', url: '/studio/piercing-helix.jpg', alt: 'Hélix piercing con strass' },
    { id: 'f6', url: '/studio/piercing-labret.jpg', alt: 'Labret para hélix o lóbulo, ópalo y strass' },
    { id: 'f7', url: '/studio/piercing-ombligo-serpiente.jpg', alt: 'Piercing de ombligo con forma de serpiente y strass' },
  ],
  barberia: [
    { id: 'b1', url: '/studio/barber-corte-1.jpg', alt: 'Corte con degradé bajo y diseño de líneas' },
    { id: 'b2', url: '/studio/barber-corte-2.jpg', alt: 'Corte con textura de rulos arriba y degradé' },
    { id: 'b3', url: '/studio/barber-corte-3.jpg', alt: 'Corte mod con nuca marcada' },
    { id: 'b4', url: '/studio/barber-corte-4.jpg', alt: 'Corte con degradé y raya diseñada' },
  ],
  lookbook: [
    { id: 'l1', url: '/images/lookbook-thorn-duo.jpg', alt: 'Thorn set' },
    { id: 'l2', url: '/images/zip-plk-cross-3.jpg', alt: 'Zip Cross' },
    { id: 'l3', url: '/images/baggy-jaque-mate-duo.jpg', alt: 'Jaque Mate' },
    { id: 'l4', url: '/images/hoodie-thorn-blanco-2.jpg', alt: 'Thorn blanco' },
    { id: 'l5', url: '/images/zip-sx-crew.jpg', alt: 'SX crew' },
    { id: 'l6', url: '/images/baggy-savaige-back.jpg', alt: 'Savaige' },
  ],
};
