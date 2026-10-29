// ─────────────────────────────────────────────────────────────
// NAREL — datos de catálogo y reglas de precio
// Reemplazar por la API / CMS cuando esté conectado.
// ─────────────────────────────────────────────────────────────

/** Descuento por pago en transferencia / efectivo (0.20 = 20% OFF). */
export const TRANSFER_DISCOUNT = 0.2;

export type Category = 'baggies' | 'bermudas' | 'boxys' | 'buzos' | 'camperas' | 'conjuntos';

export type Product = {
  id: string;
  slug: string;
  name: string;
  variant: string; // color / lavado
  category: Category;
  /** Precio de lista (tarjeta / Mercado Pago), en ARS. */
  price: number;
  /** Cuotas sin interés sobre el precio de lista (opcional). */
  installments?: number;
  image: string;
  hoverImage?: string;
  /** Ruta a un .glb para el visor 3D (Three.js / R3F) — fase 2. */
  model3d?: string;
  sizes: string[];
  soldOutSizes?: string[];
  isNew?: boolean;
  soldOut?: boolean;
  /** Si participa de un combo del Sector 2x1. */
  promoId?: PromoId;
};

export type PromoId = 'baggies' | 'bermudas' | 'boxys';

export type Promo = {
  id: PromoId;
  qty: number;
  title: string;
  kicker: string;
  total: number;
  image: string;
  imagePosition?: string;
  href: string;
};

// Combos estrella — SOLO efectivo / transferencia
export const PROMOS: Promo[] = [
  {
    id: 'baggies',
    qty: 2,
    title: 'Baggies',
    kicker: 'Denim oversize · bordado',
    total: 58000,
    image: '/images/baggy-savaige-back.jpg',
    imagePosition: '50% 60%',
    href: '/catalogo?combo=baggies',
  },
  {
    id: 'bermudas',
    qty: 2,
    title: 'Bermudas Baggies',
    kicker: 'Corte ancho · tiro bajo',
    total: 40000,
    // TODO: reemplazar por foto real de bermudas
    image: '/images/baggy-jaque-mate-duo.jpg',
    imagePosition: '50% 78%',
    href: '/catalogo?combo=bermudas',
  },
  {
    id: 'boxys',
    qty: 2,
    title: 'Boxys',
    kicker: 'Remeras boxy fit · algodón pesado',
    total: 26000,
    // TODO: reemplazar por foto real de remeras boxy
    image: '/images/zip-sx-store-2.jpg',
    imagePosition: '50% 30%',
    href: '/catalogo?combo=boxys',
  },
];

const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const WAIST = ['38', '40', '42', '44', '46', '48'];

export const PRODUCTS: Product[] = [
  {
    id: 'p1',
    slug: 'baggy-jaque-mate',
    name: 'Baggy Jaque Mate',
    variant: 'Negro denim · bordado',
    category: 'baggies',
    price: 45000,
    installments: 3,
    image: '/images/baggy-jaque-mate-flat.jpg',
    hoverImage: '/images/baggy-jaque-mate-duo-2.jpg',
    sizes: WAIST,
    soldOutSizes: ['48'],
    isNew: true,
    promoId: 'baggies',
  },
  {
    id: 'p2',
    slug: 'baggy-savaige',
    name: 'Baggy Savaige',
    variant: 'Gris nevado · carpenter',
    category: 'baggies',
    price: 45000,
    installments: 3,
    image: '/images/baggy-savaige-flat.jpg',
    hoverImage: '/images/baggy-savaige-back.jpg',
    sizes: WAIST,
    promoId: 'baggies',
  },
  {
    id: 'p3',
    slug: 'zip-cross-plk',
    name: 'Campera Zip Cross',
    variant: 'Negro / gris · bordado',
    category: 'camperas',
    price: 52000,
    installments: 3,
    image: '/images/zip-plk-cross-1.jpg',
    hoverImage: '/images/zip-plk-cross-2.jpg',
    sizes: SIZES,
    isNew: true,
  },
  {
    id: 'p4',
    slug: 'hoodie-thorn-blanco',
    name: 'Hoodie Thorn',
    variant: 'Blanco hueso · paneles negros',
    category: 'buzos',
    price: 38000,
    installments: 3,
    image: '/images/hoodie-thorn-blanco-1.jpg',
    hoverImage: '/images/hoodie-thorn-blanco-back.jpg',
    sizes: SIZES,
  },
  {
    id: 'p5',
    slug: 'baggy-smoke',
    name: 'Baggy Smoke',
    variant: 'Gris gastado · carpenter',
    category: 'baggies',
    price: 43000,
    installments: 3,
    image: '/images/baggy-smoke-front.jpg',
    hoverImage: '/images/baggy-savaige-back.jpg',
    sizes: WAIST,
    promoId: 'baggies',
  },
  {
    id: 'p6',
    slug: 'hoodie-thorn-negro',
    name: 'Hoodie Thorn',
    variant: 'Negro · paneles blancos',
    category: 'buzos',
    price: 38000,
    installments: 3,
    image: '/images/hoodie-thorn-negro-1.jpg',
    hoverImage: '/images/lookbook-thorn-duo.jpg',
    sizes: SIZES,
    soldOutSizes: ['S'],
  },
  {
    id: 'p7',
    slug: 'zip-sx-negra',
    name: 'Campera Zip SX',
    variant: 'Negro · print plata',
    category: 'camperas',
    price: 50000,
    installments: 3,
    image: '/images/zip-sx-store-2.jpg',
    hoverImage: '/images/zip-sx-store-1.jpg',
    sizes: SIZES,
  },
  {
    id: 'p8',
    slug: 'zip-sx-gris',
    name: 'Campera Zip SX',
    variant: 'Gris · print negro',
    category: 'camperas',
    price: 50000,
    installments: 3,
    image: '/images/zip-sx-crew.jpg',
    sizes: SIZES,
    soldOut: true,
  },
];

// ── helpers de precio ───────────────────────────────────────

const ars = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

export const formatARS = (n: number) => ars.format(n).replace(/\s/g, '');

/** Precio final abonando por transferencia (redondeado a $100). */
export const transferPrice = (price: number, discount = TRANSFER_DISCOUNT) =>
  Math.round((price * (1 - discount)) / 100) * 100;

export const discountLabel = (discount = TRANSFER_DISCOUNT) => `${Math.round(discount * 100)}% OFF`;
