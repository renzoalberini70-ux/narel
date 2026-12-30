import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getStorefront } from '@/lib/db';
import { ProductDetail } from '@/components/product/ProductDetail';
import { ProductCard } from '@/components/product/ProductCard';
import { modelColors, onePerModel } from '@/lib/models';

export async function generateStaticParams() {
  const { products } = await getStorefront();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { products } = await getStorefront();
  const p = products.find((x) => x.slug === params.slug);
  if (!p) return { title: 'Producto no encontrado — Narel' };
  return { title: `${p.name} — ${p.variant} | Narel`, description: p.description, openGraph: { images: [p.images[0]] } };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const { products, home } = await getStorefront();
  const product = products.find((p) => p.slug === params.slug);
  if (!product) notFound();

  // sin los otros colores de este modelo, y una sola tarjeta por cada uno de los demás
  const same = new Set(modelColors(product, products).map((p) => p.id));
  const pool = onePerModel(products.filter((p) => !(home.videoDrop && p.id === home.videoDropId) && !p.soldOut && (p.id === product.id || !same.has(p.id))));
  const related = pool.filter((p) => p.id !== product.id && (p.category === product.category || product.includes?.includes(p.id))).slice(0, 4);
  const fill = related.length < 4 ? pool.filter((p) => p.id !== product.id && !related.includes(p)).slice(0, 4 - related.length) : [];

  return (
    <>
      <ProductDetail product={product} />
      {related.length + fill.length > 0 && (
        <section className="border-t border-silver-900 bg-ink py-16 md:py-24">
          <div className="mx-auto max-w-[1400px] px-4 md:px-8">
            <h2 className="text-chrome mb-10 font-brand uppercase text-5xl md:text-6xl">También te puede gustar</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-12 md:grid-cols-4 md:gap-x-5">
              {[...related, ...fill].map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
