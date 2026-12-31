/**
 * Cadete en Santa Fe capital: es un método de envío más (se carga en el panel con precio 0),
 * pero su costo no es gratis: se coordina por WhatsApp. Se reconoce por el nombre.
 */
export const isCourier = (label: string) => /\bcadete/i.test(label);
/** Código postal de Santa Fe capital: el único donde se ofrece. */
export const COURIER_CP = 3000;
export const COURIER_PRICE_TEXT = 'A coordinar por WhatsApp';
