'use client';

import Image from '@/components/ui/SmartImage';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '@/lib/catalog';
import { EASE_SILK } from '@/lib/motion';
import { VideoCycler } from '@/components/ui/VideoCycler';

/**
 * Capa de medios de la Product Card.
 *
 * Hoy: foto principal + foto secundaria en hover (crossfade + zoom).
 * Fase 3D: si el producto trae `model3d` (.glb), al hacer hover se monta el visor.
 *   1) npm i three @react-three/fiber @react-three/drei
 *   2) crear components/product/ProductModel3D.tsx con <Canvas> + useGLTF(src) + <OrbitControls enableZoom={false} />
 *   3) descomentar el import dinámico de abajo (ssr:false → no rompe el SSR ni pesa en el first load)
 *
 * El contenedor ya tiene aspect-ratio fijo y `isolate`, así que el <Canvas> entra sin mover el layout.
 */
// import dynamic from 'next/dynamic';
// const ProductModel3D = dynamic(() => import('./ProductModel3D'), { ssr: false });

export function ProductMedia({
  product,
  hovered,
  priority = false,
}: {
  product: Product;
  hovered: boolean;
  priority?: boolean;
}) {
  const alt = product.images[1];
  const showAlt = hovered && !!alt;

  // producto con video: los videos se van turnando solos
  if (product.videos?.length) {
    return (
      <div className="absolute inset-0 isolate overflow-hidden bg-graphite">
        <motion.div className="absolute inset-0" animate={{ scale: hovered ? 1.04 : 1 }} transition={{ duration: 1.1, ease: EASE_SILK }}>
          <VideoCycler sources={product.videos} posters={product.images} label={`${product.name} — video`} />
        </motion.div>
        <span className="pointer-events-none absolute bottom-3 right-3 z-20 rounded-pill bg-void/75 px-2.5 py-1 font-grotesk text-[10px] font-bold uppercase tracking-[0.14em] text-bone">
          ▶ Video
        </span>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-void/70 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 isolate overflow-hidden bg-graphite">
      <motion.div
        className="absolute inset-0"
        animate={{ scale: hovered ? 1.06 : 1 }}
        transition={{ duration: 1.1, ease: EASE_SILK }}
      >
        <Image
          src={product.images[0]}
          alt={`${product.name} — ${product.variant}`}
          fill
          priority={priority}
          sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
          className={`object-cover transition-opacity duration-700 ease-silk ${showAlt ? 'opacity-0' : 'opacity-100'} ${
            product.soldOut ? 'grayscale' : ''
          }`}
        />
        <AnimatePresence>
          {showAlt && (
            <motion.div
              key="alt"
              className="absolute inset-0"
              initial={{ opacity: 0, clipPath: 'inset(0% 0% 100% 0%)' }}
              animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: EASE_SILK }}
            >
              <Image
                src={alt!}
                alt=""
                fill
                sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
                className="object-cover"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* {hovered && product.model3d && <ProductModel3D src={product.model3d} />} */}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-void/70 via-transparent to-transparent" />
    </div>
  );
}
