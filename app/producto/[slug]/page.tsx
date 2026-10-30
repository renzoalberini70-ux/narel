import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GRID_PRODUCTS, PRODUCTS, getProduct } from '@/lib/catalog';
import { ProductDetail } from '@/components/product/ProductDetail';
import { ProductCard } from '@/components/product/ProductCard';

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const p = getProduct(params.slug);
  if (!p) return { title: 'Producto no encontrado — Narel' };
  return { title: `${p.name} — ${p.variant} | Narel`, description: p.description, openGraph: { images: [p.images[0]] } };
}

export default function ProductPage({ params }: { params: { slug: string } }) {
  const product = getProduct(params.slug);
  if (!product) notFound();

  const pool = GRID_PRODUCTS();
  const related = pool.filter((p) => p.id !== product.id && (p.category === product.category || product.includes?.includes(p.id))).slice(0, 4);
  const fill = related.length < 4 ? pool.filter((p) => p.id !== product.id && !related.includes(p)).slice(0, 4 - related.length) : [];

  return (
    <>
      <ProductDetail product={product} />
      <section className="border-t border-silver-900 bg-ink py-16 md:py-24">
        <div className="mx-auto max-w-[1400px] px-4 md:px-8">
          <h2 className="text-chrome mb-10 font-gothic text-5xl md:text-6xl">También te puede gustar</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-12 md:grid-cols-4 md:gap-x-5">
            {[...related, ...fill].map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
