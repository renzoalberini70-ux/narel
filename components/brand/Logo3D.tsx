'use client';

/**
 * Logo NL en 3D con CSS puro: capas del PNG apiladas en Z (espesor de metal) y giro continuo.
 * Optimizado para equipos flojos:
 *  - las capas internas usan un PNG ya oscurecido (cero `filter` recalculado por frame)
 *  - 7 capas en vez de 9 · `will-change: transform` para que gire en la GPU
 *  - se pausa solo fuera de pantalla (OffscreenPauser)
 */
export function Logo3D({ size = 48, depth = 7, speed = 7, className = '' }: { size?: number; depth?: number; speed?: number; className?: string }) {
  const base = size <= 80 ? '/brand/narel-mark-sm' : '/brand/narel-mark';
  const step = size / 75;
  const mid = (depth - 1) / 2;

  return (
    <span aria-hidden className={`relative inline-block shrink-0 [perspective:600px] ${className}`} style={{ width: size, height: size * 0.9 }}>
      <span className="absolute inset-0 animate-logo-spin will-change-transform [transform-style:preserve-3d]" style={{ animationDuration: `${speed}s` }}>
        {Array.from({ length: depth }, (_, i) => {
          const front = i === depth - 1;
          const back = i === 0;
          const src = front || back ? `${base}.png` : `${base}-edge.png`;
          const sides = front ? [false] : back ? [true] : [false, true];
          return sides.map((flip) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${i}-${flip}`}
              src={src}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full select-none object-contain [backface-visibility:hidden]"
              style={{ transform: `translateZ(${(i - mid) * step}px)${flip ? ' rotateY(180deg)' : ''}` }}
            />
          ));
        })}
      </span>
    </span>
  );
}
