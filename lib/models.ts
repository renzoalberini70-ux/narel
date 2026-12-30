import type { Product } from './catalog';

/**
 * Modelos con varios colores (boxys y slim fit): en la base cada color es un producto con su stock,
 * y la tienda los junta en una sola ficha. Dos prendas son el mismo modelo si tienen el mismo nombre y categoría.
 */
export const isBoxy = (name: string) => /\bboxys?\b/i.test(name);
/** Prendas que juntan sus colores en una sola ficha. */
const joinsColors = (name: string) => isBoxy(name) || /\bslim\s*fit\b/i.test(name);

const modelKey = (p: Product) =>
  joinsColors(p.name) ? `${p.category}|${p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()}` : p.id;

/** Todos los colores del modelo, siempre en el mismo orden. Solo él mismo si no tiene otros. */
export function modelColors(product: Product, products: Product[]): Product[] {
  const key = modelKey(product);
  const colors = products.filter((p) => modelKey(p) === key);
  return colors.length > 1 ? colors.sort((a, b) => a.variant.localeCompare(b.variant, 'es')) : [product];
}

/** Una prenda por modelo: el primer color con stock (o el primero, si están todos agotados). */
export function onePerModel(products: Product[]): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const p of products) {
    const key = modelKey(p);
    if (seen.has(key)) continue;
    seen.add(key);
    const colors = modelColors(p, products);
    out.push(colors.find((c) => !c.soldOut) ?? colors[0]);
  }
  return out;
}
