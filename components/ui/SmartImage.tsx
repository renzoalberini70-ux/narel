'use client';

import NextImage, { type ImageProps } from 'next/image';
import { BLUR_DATA } from '@/lib/blur-data';

/**
 * next/image + vista previa borrosa automática.
 * Las fotos de public/images tienen su miniatura en lib/blur-data.ts (npm run images):
 * se ve al instante y la foto real aparece encima cuando termina de cargar.
 * Las fotos subidas desde el panel no tienen miniatura: se ve el fondo del contenedor.
 */
export default function SmartImage(props: ImageProps) {
  const src = typeof props.src === 'string' ? props.src : '';
  const blur = props.blurDataURL ?? BLUR_DATA[src];
  return <NextImage {...props} {...(blur ? { placeholder: 'blur' as const, blurDataURL: blur } : {})} />;
}
