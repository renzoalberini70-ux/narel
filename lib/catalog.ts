// ─────────────────────────────────────────────────────────────
// NAREL — datos de catálogo, reglas de precio y configuración de tienda
// Reemplazar por la API / CMS cuando esté conectado.
// ─────────────────────────────────────────────────────────────

import type { CardPrices } from './combos';

/** Descuento por pago en transferencia / Mercado Pago / efectivo (0.20 = 20% OFF). */
export const TRANSFER_DISCOUNT = 0.2;

/** Días que una prenda muestra la etiqueta NUEVO desde su `addedAt`. */
export const NEW_DAYS = 21;

/** WhatsApp de la tienda (formato internacional sin + ni espacios). */
export const WHATSAPP_NUMBER = '5493425903077';
export const WHATSAPP_DISPLAY = '+54 9 3425 90-3077';
export const waLink = (text: string, number: string = WHATSAPP_NUMBER) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

/** Instagram del local. */
export const INSTAGRAM_URL = 'https://www.instagram.com/narel_local/';
export const INSTAGRAM_HANDLE = '@narel_local';

/** Local físico (lo usan la sección Estudio y las preguntas frecuentes). */
export const STORE_ADDRESS = 'San Martín 2029, local 1';
export const STORE_MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('San Martín 2029, Santa Fe, Argentina');

/** Estudio de tatuajes y piercings + barbería (mismo local). */
export const TATTOO_INSTAGRAM_URL = 'https://www.instagram.com/malditoduendesf/';
export const TATTOO_INSTAGRAM_HANDLE = '@malditoduendesf';
export const BARBER_INSTAGRAM_URL = 'https://www.instagram.com/narel_barber/';
export const BARBER_INSTAGRAM_HANDLE = '@narel_barber';

/** WhatsApp para turnos (formato internacional, con el 9 de celular). */
export const TATTOO_WHATSAPP = '5493424782470';
export const TATTOO_WHATSAPP_DISPLAY = '+54 342 478-2470';
export const BARBER_WHATSAPP = '5493425285118';
export const BARBER_WHATSAPP_DISPLAY = '+54 342 528-5118';
export const waLinkTo = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

/** Envío gratis desde este monto (después de descuentos). */
export const FREE_SHIPPING_FROM = 100000;
export const MAX_INSTALLMENTS = 3;

/** Id de categoría (las categorías se administran desde el panel → Secciones). */
export type Category = string;
export type PromoId = string;

export type SizeGroup = {
  label: string;
  sizes: string[];
  soldOut?: string[];
  /** Unidades disponibles por talle, con tope MAX_QTY (la tienda no ve el stock real si sobra). */
  left?: Record<string, number>;
};

/** Máximo de unidades de un mismo producto y talle por carrito. */
export const MAX_QTY = 10;

/**
 * Cuántas unidades se pueden pedir de un producto en un talle ("M" o "Campera L / Baggy 42").
 * En conjuntos manda el grupo con menos unidades.
 */
export function maxQty(p: Pick<Product, 'sizeGroups' | 'soldOut'>, sizeText: string): number {
  if (p.soldOut) return 0;
  const leftOf = (g: SizeGroup, s: string) => (g.soldOut?.includes(s) ? 0 : g.left?.[s] ?? MAX_QTY);
  if (p.sizeGroups.length === 1) return Math.min(MAX_QTY, leftOf(p.sizeGroups[0], sizeText));
  const parts = sizeText.split(' / ');
  let max = MAX_QTY;
  for (const g of p.sizeGroups) {
    const part = parts.find((x) => x.startsWith(`${g.label} `));
    if (!part) return 0;
    max = Math.min(max, leftOf(g, part.slice(g.label.length + 1)));
  }
  return max;
}

export type Product = {
  id: string;
  slug: string;
  name: string;
  variant: string;
  description: string;
  /** Detalles en lista (uno por renglón en el panel). */
  details?: string[];
  category: Category;
  /** Precio de lista (tarjeta), en ARS. */
  price: number;
  /** Precio "antes" para conjuntos o rebajas (se muestra tachado). */
  compareAt?: number;
  installments?: number;
  images: string[]; // [0] principal, [1] hover, resto galería (en productos con video: portadas)
  /** Videos (mp4, sin audio). Si hay, la tarjeta muestra video y va pasando de uno a otro. */
  videos?: string[];
  /** Ruta a un .glb para el visor 3D (Three.js / R3F) — fase 2. */
  model3d?: string;
  /** Un solo grupo para prendas sueltas; varios para conjuntos (campera + baggy). */
  sizeGroups: SizeGroup[];
  /** Fecha de alta (ISO). Define la etiqueta NUEVO. */
  addedAt: string;
  soldOut?: boolean;
  promoId?: PromoId;
  /** Precio fijo: `price` ya es el promocional de efectivo / transferencia / Mercado Pago y no lleva el % OFF (sale de su combo, ver Promo). */
  fixedPrice?: boolean;
  /** Precio de lista de una unidad con tarjeta. Solo en las de precio fijo. */
  card?: CardPrices;
  /** Ids de las prendas que forman un conjunto. */
  includes?: string[];
};

export type Promo = {
  id: PromoId;
  qty: number;
  title: string;
  kicker: string;
  total: number;
  /** Portada. */
  image: string;
  imagePosition?: string;
  /** Más fotos: en la tienda van pasando después de la portada. */
  gallery?: string[];
  /** Precio fijo: el precio de sus prendas es el promocional y no llevan el % OFF, ni sueltas ni en combo. */
  fixedPrice?: boolean;
  /** Precio de lista del combo con tarjeta. */
  card?: CardPrices;
  /** Recargos sobre el promocional (0.36 = 36%). Solo llegan al panel: la tienda recibe `card`, ya calculado. */
  creditSurcharge?: number;
  debitSurcharge?: number;
};

// Combos estrella — SOLO efectivo / transferencia / Mercado Pago
/** Valores iniciales: después se editan desde el panel (Secciones → Sector 2x1). */
export const SEED_PROMOS: Promo[] = [
  { id: 'baggies', qty: 2, title: 'Baggys', kicker: 'Denim oversize · bordado', total: 58000, image: '/images/baggy-savaige-back.jpg', imagePosition: '50% 60%' },
  // TODO: reemplazar por foto real de bermudas
  { id: 'bermudas', qty: 2, title: 'Bermudas', kicker: 'Corte ancho · tiro bajo', total: 40000, image: '/images/baggy-jaque-mate-duo.jpg', imagePosition: '50% 78%' },
  // TODO: reemplazar por foto real de remeras boxy
  { id: 'boxys', qty: 2, title: 'Boxys', kicker: 'Remeras boxy fit · algodón pesado', total: 26000, image: '/images/zip-sx-store-2.jpg', imagePosition: '50% 30%' },
];

const TOPS = ['S', 'M', 'L', 'XL', 'XXL'];
const WAIST = ['38', '40', '42', '44', '46', '48'];
const SHOES = ['37', '38', '39', '40', '41', '42', '43', '44'];

// fechas relativas para que la demo siempre tenga "nuevos"
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();

/** Catálogo inicial: se copia a la base del panel la primera vez. Después se edita desde /panel. */
export const SEED_PRODUCTS: Product[] = [
  {
    id: 'z1',
    slug: 'stroye-logan-puff',
    name: 'Stroye Logan Puff',
    variant: 'Negro / blanco · llamas',
    description: 'Zapatilla skate de gamuza y lona negra con llamas blancas aplicadas, cordones puff extra anchos y suela vulcanizada blanca.',
    category: 'zapatillas',
    price: 75000, // TODO: precio real
    installments: 3,
    images: ['/images/stroye-logan-puff-1.jpg', '/images/stroye-logan-puff-2.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: SHOES }],
    addedAt: daysAgo(0),
  },
  {
    id: 'z2',
    slug: 'dc-court-graffik-white',
    name: 'DC Court Graffik White',
    variant: 'Blanco / negro',
    description: 'La clásica DC Court Graffik en cuero blanco con detalles negros texturados, capellada acolchada y cordones anchos.',
    category: 'zapatillas',
    price: 95000, // TODO: precio real
    installments: 3,
    images: ['/images/dc-court-graffik-1.jpg', '/images/dc-court-graffik-2.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: SHOES }],
    addedAt: daysAgo(0),
  },
  {
    id: 'p10',
    slug: 'zip-pink-dark-moon',
    name: 'Zip Pink Dark Moon',
    variant: 'Rosa · bordado Dark Moon',
    description:
      'Campera zip rosa de frisa pesada, capucha amplia y bordado "Dark Moon" en el frente. De la campaña "Narel si garpa": rompiendo estereotipos con el color más bardeado del streetwear.',
    category: 'camperas',
    price: 52000, // TODO: precio real
    installments: 3,
    videos: ['/videos/pink-si-garpa-hd.mp4', '/videos/pink-dark-moon.mp4'],
    images: ['/images/pink-si-garpa-poster.jpg', '/images/pink-dark-moon-poster.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: TOPS }],
    addedAt: daysAgo(0),
  },
  {
    id: 'p9',
    slug: 'conjunto-cross-jaque-mate',
    name: 'Conjunto Cross × Jaque Mate',
    variant: 'Campera zip gris + baggy negro',
    description:
      'El combo de la temporada: campera zip Cross gris con bordado gótico y vivos blancos, más el baggy Jaque Mate en denim negro con bordado en los bolsillos. Elegí el talle de cada prenda.',
    category: 'conjuntos',
    price: 85000,
    compareAt: 97000,
    installments: 3,
    images: ['/images/conjunto-cross-jaque.jpg', '/images/baggy-jaque-mate-duo.jpg', '/images/zip-plk-cross-2.jpg', '/images/baggy-jaque-mate-flat.jpg'],
    sizeGroups: [
      { label: 'Campera', sizes: TOPS },
      { label: 'Baggy', sizes: WAIST, soldOut: ['48'] },
    ],
    addedAt: daysAgo(2),
    includes: ['p3', 'p1'],
  },
  {
    id: 'p1',
    slug: 'baggy-jaque-mate',
    name: 'Baggy Jaque Mate',
    variant: 'Negro denim · bordado',
    description: 'Denim negro de peso medio, calce baggy de tiro medio y botamanga ancha. Bordado "Jaque / Mate" en ambos bolsillos traseros.',
    category: 'baggies',
    price: 45000,
    installments: 3,
    images: ['/images/baggy-jaque-mate-flat.jpg', '/images/baggy-jaque-mate-duo-2.jpg', '/images/baggy-jaque-mate-duo.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: WAIST, soldOut: ['48'] }],
    addedAt: daysAgo(5),
    promoId: 'baggies',
  },
  {
    id: 'p2',
    slug: 'baggy-savaige',
    name: 'Baggy Savaige',
    variant: 'Gris nevado · carpenter',
    description: 'Lavado nevado con desgaste en muslos, presilla carpenter lateral y estampa "Savaige" en los bolsillos traseros.',
    category: 'baggies',
    price: 45000,
    installments: 3,
    images: ['/images/baggy-savaige-flat.jpg', '/images/baggy-savaige-back.jpg', '/images/baggy-smoke-front.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: WAIST }],
    addedAt: daysAgo(40),
    promoId: 'baggies',
  },
  {
    id: 'p3',
    slug: 'zip-cross-plk',
    name: 'Campera Zip Cross',
    variant: 'Gris / negro · bordado',
    description: 'Frisa pesada, cierre doble de dos vías, vivos blancos en mangas y bordado gótico Cross en el frente. Calce oversize cropped.',
    category: 'camperas',
    price: 52000,
    installments: 3,
    images: ['/images/zip-plk-cross-1.jpg', '/images/zip-plk-cross-2.jpg', '/images/zip-plk-cross-3.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: TOPS }],
    addedAt: daysAgo(8),
  },
  {
    id: 'p4',
    slug: 'hoodie-thorn-blanco',
    name: 'Hoodie Thorn',
    variant: 'Blanco hueso · paneles negros',
    description: 'Buzo canguro de frisa con paneles laterales en contraste, estampa tribal Thorn en pecho, espalda y mangas.',
    category: 'buzos',
    price: 38000,
    installments: 3,
    images: ['/images/hoodie-thorn-blanco-1.jpg', '/images/hoodie-thorn-blanco-back.jpg', '/images/hoodie-thorn-blanco-2.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: TOPS }],
    addedAt: daysAgo(30),
  },
  {
    id: 'p5',
    slug: 'baggy-smoke',
    name: 'Baggy Smoke',
    variant: 'Gris gastado · carpenter',
    description: 'Lavado gris humo con efecto gastado, calce extra ancho y presilla carpenter.',
    category: 'baggies',
    price: 43000,
    installments: 3,
    images: ['/images/baggy-smoke-front.jpg', '/images/baggy-savaige-back.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: WAIST }],
    addedAt: daysAgo(45),
    promoId: 'baggies',
  },
  {
    id: 'p6',
    slug: 'hoodie-thorn-negro',
    name: 'Hoodie Thorn',
    variant: 'Negro · paneles blancos',
    description: 'Buzo canguro negro con paneles laterales blancos y estampa tribal Thorn en blanco.',
    category: 'buzos',
    price: 38000,
    installments: 3,
    images: ['/images/hoodie-thorn-negro-1.jpg', '/images/lookbook-thorn-duo.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: TOPS, soldOut: ['S'] }],
    addedAt: daysAgo(12),
  },
  {
    id: 'p7',
    slug: 'zip-sx-negra',
    name: 'Campera Zip SX',
    variant: 'Negro · print plata',
    description: 'Campera de frisa con print SX plateado de gran tamaño, paneles laterales grises y puños elastizados.',
    category: 'camperas',
    price: 50000,
    installments: 3,
    images: ['/images/zip-sx-store-2.jpg', '/images/zip-sx-store-1.jpg', '/images/zip-sx-crew.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: TOPS }],
    addedAt: daysAgo(50),
  },
  {
    id: 'p8',
    slug: 'zip-sx-gris',
    name: 'Campera Zip SX',
    variant: 'Gris · print negro',
    description: 'Versión gris de la Zip SX con print negro.',
    category: 'camperas',
    price: 50000,
    installments: 3,
    images: ['/images/zip-sx-crew.jpg', '/images/zip-sx-store-1.jpg'],
    sizeGroups: [{ label: 'Talle', sizes: TOPS }],
    addedAt: daysAgo(60),
    soldOut: true,
  },
];

export const FEATURED_SET_ID = 'p9';
/** Drop destacado en video (sección propia en la home, no aparece en la grilla). */
export const VIDEO_DROP_ID = 'p10';

// ── reglas ──────────────────────────────────────────────────

export const isNew = (p: Product, now = Date.now(), days = NEW_DAYS) => now - new Date(p.addedAt).getTime() < days * 864e5;

export type Badge = { label: string; tone: 'chrome' | 'outline' | 'solid' };

/** Etiquetas de la prenda: NUEVO, conjunto, 2x1, % OFF transferencia. */
export function badgesFor(p: Product, discount = TRANSFER_DISCOUNT, newDays = NEW_DAYS): Badge[] {
  const b: Badge[] = [];
  if (isNew(p, Date.now(), newDays)) b.push({ label: 'Nuevo', tone: 'chrome' });
  if (p.compareAt && !p.fixedPrice) b.push({ label: `Conjunto −${Math.round((1 - p.price / p.compareAt) * 100)}%`, tone: 'solid' });
  if (p.promoId) b.push({ label: 'Entra en 2x1', tone: 'outline' });
  if (!p.soldOut && !p.fixedPrice) b.push({ label: `${Math.round(discount * 100)}% OFF transf. / MP`, tone: 'outline' });
  return b;
}

// ── medios de pago / envío ─────────────────────────────────

export type PaymentMethod = { id: string; label: string; detail: string; highlight?: boolean; logo?: string };

/** `fixed`: prenda de precio fijo, sin % OFF. */
export function paymentMethods(discount = TRANSFER_DISCOUNT, maxInstallments = MAX_INSTALLMENTS, fixed = false): PaymentMethod[] {
  return [
    { id: 'transfer', label: 'Transferencia', detail: fixed ? 'Precio promocional' : discountLabel(discount), highlight: true, logo: '/pay/transferencia.png' },
    { id: 'cash', label: 'Efectivo', detail: fixed ? 'Precio promocional' : `${discountLabel(discount)} · en local`, highlight: true },
    { id: 'mp', label: 'Mercado Pago', detail: fixed ? 'Precio promocional' : discountLabel(discount), highlight: true, logo: '/pay/mercadopago.png' },
    { id: 'tarjetas', label: 'Tarjeta de débito y crédito', detail: 'Débito y crédito', logo: '/pay/tarjeta.png' },
    { id: 'master', label: 'Mastercard', detail: `${maxInstallments} cuotas s/ interés`, logo: '/pay/mastercard.png' },
    { id: 'naranja', label: 'Naranja X', detail: 'Plan Z', logo: '/pay/naranjax.png' },
  ];
}

export const PAYMENT_METHODS = paymentMethods();

/** Logos que se muestran en todas las tarjetas y fichas. */
export const PAYMENT_LOGOS = PAYMENT_METHODS.filter((m) => m.logo) as (PaymentMethod & { logo: string })[];

export const SHIPPING_METHODS = ['Correo Argentino', 'Retiro en local'];

/** Logo de un medio de envío según su nombre (los de Configuración del panel). Null = se muestra el texto. */
export function shippingLogo(label: string): { src: string; bg: string } | null {
  const n = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '');
  if (n.includes('correo')) return { src: '/envios/correo-argentino.png', bg: '#FFCE00' };
  if (n.includes('retiro')) return { src: '/envios/retiro-local.png', bg: '#E63A08' };
  return null;
}

// ── helpers de precio ───────────────────────────────────────

const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
export const formatARS = (n: number) => ars.format(n).replace(/\s/g, '');

/** Precio final de una prenda por transferencia / Mercado Pago / efectivo: redondeado a $100, o el precio tal cual si es de precio fijo. */
export const transferPrice = (p: Pick<Product, 'price' | 'fixedPrice'>, discount = TRANSFER_DISCOUNT) =>
  p.fixedPrice ? p.price : Math.round((p.price * (1 - discount)) / 100) * 100;

export function discountLabel(discount = TRANSFER_DISCOUNT) {
  return `${Math.round(discount * 100)}% OFF`;
}

export const installmentValue = (p: Product) =>
  p.installments ? Math.ceil(p.price / p.installments / 10) * 10 : null;
