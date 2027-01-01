// ─────────────────────────────────────────────────────────────
// Tipos de la base de la tienda (panel + storefront).
// Se pueden importar desde componentes cliente (no tocan el disco).
// ─────────────────────────────────────────────────────────────
import type { DropClockConfig } from './drop-clock';
import type { Product, Promo } from './catalog';
import type { MixedCombo, PriceRules, QuoteTotals } from './combos';

/** Stock por talle. Clave: `${grupo}|${talle}` → "Talle|M", "Campera|L", "Baggy|42". */
export type StockMap = Record<string, number>;

export type SizeGroupDef = { label: string; sizes: string[] };

/** Producto tal como se guarda en la base. La tienda lo convierte a `Product` (con agotados calculados). */
export type DbProduct = Omit<Product, 'soldOut' | 'sizeGroups'> & {
  sizeGroups: SizeGroupDef[];
  stock: StockMap;
  /** Si está apagado no aparece en la tienda. */
  visible: boolean;
  /** Costo por unidad (opcional, solo para ver el margen en el panel). */
  cost?: number;
  sku?: string;
  createdAt: string;
  updatedAt: string;
};

export type CategoryDef = {
  id: string;
  label: string;
  visible: boolean;
  /** Talles que se cargan por defecto al crear un producto de esta categoría. */
  sizes: string[];
};

export type PromoDef = Promo & { visible: boolean };
/** Fotos por combo, contando la portada (mismo tope que admin_save_promo_photos). */
export const PROMO_PHOTOS_MAX = 6;

export type HomeConfig = {
  banner: boolean;
  promos: boolean;
  videoDrop: boolean;
  featuredSet: boolean;
  catalog: boolean;
  lookbook: boolean;
  instagram: boolean;
  videoDropId: string;
  featuredSetId: string;
  /** Textos y foto de los destacados (panel → Destacados). Vacío = lo del producto. */
  content: HomeContent;
};

export type HomeContent = {
  /** Reloj "Drop en proceso". Sin guardar = no se muestra. */
  clock?: DropClockConfig;
  /** media: fotos / videos propios del drop (máx. 2, el primero es el principal). Vacío = los videos del producto. */
  drop: { kicker?: string; eyebrow?: string; title?: string; description?: string; media?: HomeMedia[] };
  set: { kicker?: string; title?: string; description?: string; image?: string; cta?: string };
};

export type HomeMedia = { type: 'image' | 'video'; url: string };
export const HOME_MEDIA_MAX = 2;

/** Etiqueta de fábrica del drop según lo que muestra: "en video", "en foto" o "en foto y video". */
export function dropKicker(kinds: ('image' | 'video')[]) {
  const img = kinds.includes('image');
  const vid = kinds.includes('video') || kinds.length === 0;
  return `Drop destacado · ${img && vid ? 'en foto y video' : img ? 'en foto' : 'en video'}`;
}

/** Textos de fábrica de los destacados (si el panel los deja vacíos). */
export const HOME_DEFAULTS = {
  drop: { kicker: 'Drop destacado · en video', eyebrow: 'Narel si garpa' },
  set: { kicker: 'Conjunto destacado de la semana', cta: 'Llevar el conjunto' },
} as const;

/**
 * Método de envío. `zones`: precio por zona de código postal (z1 Santa Fe capital … z5 Patagonia; null = no llega).
 * Sin `zones` se cobra `price` fijo. `price` también es el valor de referencia para pedidos cargados a mano.
 */
export type ShippingMethod = { id: string; label: string; price: number; pickup?: boolean; zones?: (number | null)[] };

/** Zonas de envío desde Santa Fe capital (el código postal → zona lo resuelve la base). */
export const SHIPPING_ZONES = [
  { n: 1, label: 'Zona 1', hint: 'Santa Fe capital y alrededores' },
  { n: 2, label: 'Zona 2', hint: 'Resto de Santa Fe, Entre Ríos, Córdoba, norte de Bs. As.' },
  { n: 3, label: 'Zona 3', hint: 'CABA, GBA, oeste de Bs. As., Corrientes, Chaco, Sgo. del Estero' },
  { n: 4, label: 'Zona 4', hint: 'NOA, Cuyo, Misiones, Formosa, La Pampa, sur de Bs. As.' },
  { n: 5, label: 'Zona 5', hint: 'Patagonia' },
] as const;

/** Respuesta del calculador de envío (/api/envio?cp=…). */
export type ShippingQuote =
  | { ok: true; zip: number; zone: number; province: string; freeShippingFrom: number; methods: { id: string; label: string; price: number }[] }
  | { ok: false };

export type Settings = {
  /** 0.2 = 20% OFF por transferencia / Mercado Pago / efectivo. */
  transferDiscount: number;
  freeShippingFrom: number;
  maxInstallments: number;
  newDays: number;
  /** Total de unidades a partir del cual una prenda cuenta como "últimas unidades". */
  lowStockThreshold: number;
  whatsappNumber: string;
  whatsappDisplay: string;
  instagramUrl: string;
  instagramHandle: string;
  /** Mensajes de la barra de anuncios (uno por renglón). */
  announcements: string[];
  shippingMethods: ShippingMethod[];
  /** Alias / CBU para mandar los datos de transferencia por WhatsApp. */
  transferInfo: string;
  ownerName: string;
};

// ── pedidos ─────────────────────────────────────────────────

export type OrderStatus = 'esperando_pago' | 'pagado' | 'despachado' | 'entregado' | 'cancelado';
/** 'tarjeta' es de los pedidos viejos, cuando crédito y débito iban juntos: ya no se puede elegir. */
export type PaymentMethodId = 'a_definir' | 'transferencia' | 'efectivo' | 'mercadopago' | 'tarjeta' | 'credito' | 'debito';
export type OrderOrigin = 'web' | 'whatsapp' | 'instagram' | 'local';

export type OrderItem = {
  productId: string;
  name: string;
  variant: string;
  image?: string;
  /** Texto del talle: "M" o "Campera L / Baggy 42". */
  size: string;
  /** Claves de stock que descuenta una unidad: ["Talle|M"] o ["Campera|L","Baggy|42"]. */
  stockKeys: string[];
  qty: number;
  unitPrice: number;
};

export type OrderEvent = { at: string; text: string };

export type Order = {
  id: string;
  code: string;
  createdAt: string;
  updatedAt: string;
  origin: OrderOrigin;
  status: OrderStatus;
  paymentMethod: PaymentMethodId;
  customer: { name: string; phone: string; email: string; dni: string };
  shipping: {
    methodId: string;
    methodLabel: string;
    pickup: boolean;
    address: string;
    city: string;
    province: string;
    zip: string;
    cost: number;
    tracking: string;
  };
  items: OrderItem[];
  /** Reglas de precio con que se hizo (ver lib/combos.ts). */
  priceRules: PriceRules;
  /** % OFF aplicado por el medio de pago (0.2 = 20%). */
  discountPct: number;
  /** Lo que se les descuenta a las prendas de los combos comunes con este medio de pago. */
  comboDiscount: number;
  /** Lo que se cobra por las prendas de precio fijo con este medio de pago (puede ser más que su suma: con tarjeta va el precio de lista). */
  fixedCharge: number;
  /** Precios con que se hizo el pedido, para cada medio de pago (ver lib/combos.ts). */
  quote: QuoteTotals;
  /** Descuento manual en pesos (arreglos, redondeos, etc.). */
  extraDiscount: number;
  subtotal: number;
  total: number;
  /** Lo que escribió el cliente. */
  note: string;
  /** Nota privada del local. */
  internalNote: string;
  /** true cuando el stock ya se descontó (al pasar a pagado). */
  stockApplied: boolean;
  history: OrderEvent[];
  /** Pagos online (Mercado Pago), el más nuevo primero. */
  payments: OrderPayment[];
  paidAt: string | null;
  /** Comprobante de transferencia que subió el cliente (link temporal, solo panel). */
  receiptUrl?: string;
  /** El cliente subió el comprobante (aunque no se haya podido armar el link para verlo). */
  hasReceipt?: boolean;
};

export type OrderPayment = {
  providerId: string;
  /** approved · pending · in_process · rejected · cancelled · refunded · charged_back… */
  status: string;
  statusDetail: string;
  /** visa, master, naranja, rapipago, pagofacil, account_money… */
  method: string;
  /** credit_card, debit_card, ticket, account_money… */
  type: string;
  installments: number;
  amount: number;
  ticketUrl: string;
  updatedAt: string;
};

export const MP_STATUS_LABEL: Record<string, string> = {
  approved: 'Aprobado',
  authorized: 'Autorizado',
  pending: 'Pendiente',
  in_process: 'En revisión',
  in_mediation: 'En disputa',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
  refunded: 'Devuelto',
  charged_back: 'Contracargo',
};

export const MP_TYPE_LABEL: Record<string, string> = {
  credit_card: 'Crédito',
  debit_card: 'Débito',
  prepaid_card: 'Prepaga',
  ticket: 'Efectivo',
  account_money: 'Dinero en cuenta',
  digital_currency: 'Cuotas sin tarjeta',
  bank_transfer: 'Transferencia',
};

// ── arrepentimientos (Res. 424/2020) ───────────────────────

export type ReturnStatus = 'pendiente' | 'en_proceso' | 'resuelto' | 'rechazado';

export type ReturnRequest = {
  id: string;
  code: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  dni: string;
  orderCode: string;
  purchaseDate: string;
  reason: string;
  status: ReturnStatus;
  internalNote: string;
  history: OrderEvent[];
};

export type Db = {
  version: 1;
  products: DbProduct[];
  categories: CategoryDef[];
  promos: PromoDef[];
  /** Combo mixto (1 Boxy + 1 Bermuda). */
  mix?: MixedCombo;
  home: HomeConfig;
  settings: Settings;
  orders: Order[];
  returns: ReturnRequest[];
};

/** Lo que recibe la tienda (sin pedidos ni datos privados). */
export type Storefront = {
  products: Product[];
  categories: CategoryDef[];
  promos: PromoDef[];
  /** Combo mixto, solo si está prendido junto con sus dos combos. */
  mix?: MixedCombo;
  home: HomeConfig;
  settings: Omit<Settings, 'transferInfo' | 'ownerName'>;
};

// ── etiquetas ───────────────────────────────────────────────

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  esperando_pago: 'Esperando pago',
  pagado: 'Para preparar',
  despachado: 'Despachado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

export const PAYMENT_LABEL: Record<PaymentMethodId, string> = {
  a_definir: 'A definir',
  transferencia: 'Transferencia',
  efectivo: 'Efectivo',
  mercadopago: 'Mercado Pago',
  tarjeta: 'Tarjeta',
  credito: 'Tarjeta de crédito',
  debito: 'Tarjeta de débito',
};

export const ORIGIN_LABEL: Record<OrderOrigin, string> = {
  web: 'Web',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  local: 'Local',
};

export const RETURN_STATUS_LABEL: Record<ReturnStatus, string> = {
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  resuelto: 'Resuelto',
  rechazado: 'Rechazado',
};

/** Medios que se pueden elegir hoy ('tarjeta' solo aparece en los pedidos viejos que ya lo tenían). */
export const PAYMENT_CHOICES = (Object.keys(PAYMENT_LABEL) as PaymentMethodId[]).filter((p) => p !== 'tarjeta');

// ── helpers puros (cliente y servidor) ──────────────────────

export const stockKey = (group: string, size: string) => `${group}|${size}`;

export const totalStock = (p: Pick<DbProduct, 'sizeGroups' | 'stock'>) =>
  p.sizeGroups.reduce((a, g) => a + g.sizes.reduce((b, s) => b + Math.max(0, p.stock[stockKey(g.label, s)] ?? 0), 0), 0);

/**
 * Unidades vendibles: para conjuntos (varios grupos) es el mínimo entre grupos,
 * porque cada venta saca una unidad de cada grupo.
 */
export const sellableStock = (p: Pick<DbProduct, 'sizeGroups' | 'stock'>) => {
  if (p.sizeGroups.length <= 1) return totalStock(p);
  return Math.min(
    ...p.sizeGroups.map((g) => g.sizes.reduce((b, s) => b + Math.max(0, p.stock[stockKey(g.label, s)] ?? 0), 0)),
  );
};

/** "Campera L / Baggy 42" → ["Campera|L","Baggy|42"]; "M" → ["Talle|M"]. Null si no coincide con los grupos. */
export function stockKeysFor(groups: SizeGroupDef[], sizeText: string): string[] | null {
  if (groups.length === 1) {
    const g = groups[0];
    return g.sizes.includes(sizeText) ? [stockKey(g.label, sizeText)] : null;
  }
  const parts = sizeText.split(' / ');
  if (parts.length !== groups.length) return null;
  const keys: string[] = [];
  for (const g of groups) {
    const part = parts.find((x) => x.startsWith(`${g.label} `));
    if (!part) return null;
    const size = part.slice(g.label.length + 1);
    if (!g.sizes.includes(size)) return null;
    keys.push(stockKey(g.label, size));
  }
  return keys;
}

export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

/** Normaliza nombres para comparar ("Buzo Frizado GU - Negro" ≈ "buzo frizado gu negro"). */
export const normName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Prenda que se puede sumar a un conjunto: el conjunto usa sus talles y su stock. */
export type SetCandidate = { id: string; name: string; variant: string; image?: string; categoryLabel: string; sizes: string[]; stock: Record<string, number> };

/** Prendas que se pueden sumar a un conjunto (formulario de producto del panel). */
export function setCandidates(products: DbProduct[], categories: CategoryDef[]): SetCandidate[] {
  return products
    .filter((p) => !p.includes?.length && p.sizeGroups.length === 1)
    .map((p) => {
      const g = p.sizeGroups[0];
      return {
        id: p.id,
        name: p.name,
        variant: p.variant,
        image: p.images[0],
        categoryLabel: categories.find((c) => c.id === p.category)?.label ?? 'Prenda',
        sizes: g.sizes,
        stock: Object.fromEntries(g.sizes.map((s) => [s, p.stock[stockKey(g.label, s)] ?? 0])),
      };
    });
}

/** Nombre completo para Excel / carpetas de fotos: "Nombre - Variante". */
export const fullName = (p: { name: string; variant: string }) => (p.variant ? `${p.name} - ${p.variant}` : p.name);

/** Pedidos que el local tiene que atender: pagados para preparar y transferencias, que se confirman a mano. */
export const needsAttention = (o: Pick<Order, 'status' | 'paymentMethod'>) =>
  o.status === 'pagado' || (o.status === 'esperando_pago' && o.paymentMethod === 'transferencia');

/** Transferencia con comprobante subido que falta confirmar. */
export const receiptToReview = (o: Pick<Order, 'status' | 'hasReceipt'>) => o.status === 'esperando_pago' && !!o.hasReceipt;
