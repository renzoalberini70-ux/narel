'use client';

/**
 * Logo NL en 3D con CSS puro: capas del PNG apiladas en Z (espesor de metal) y giro continuo.
 * Optimizado para equipos flojos:
 *  - las capas internas usan un PNG ya oscurecido (cero `filter` recalculado por frame)
 *  - pocas capas en tamaños chicos · `will-change: transform` para que gire en la GPU
 *  - se pausa solo fuera de pantalla (OffscreenPauser)
 *
 * El espesor total es siempre el 8% del ancho: en grande se usan más capas (más juntas)
 * para que el canto se vea macizo y no como contornos sueltos.
 * `perspective` se puede escalar (la intro usa una proporcional al tamaño para verse igual que
 * el logo de la navbar cuando se achica hasta su lugar).
 */
export function Logo3D({
  size = 48,
  unit = 'px',
  depth,
  speed = 5,
  perspective = 600,
  className = '',
}: {
  size?: number;
  /** 'em' = el logo escala con el texto que lo rodea (size en em). */
  unit?: 'px' | 'em';
  depth?: number;
  speed?: number;
  perspective?: number;
  className?: string;
}) {
  const em = unit === 'em';
  const base = !em && size <= 80 ? '/brand/narel-mark-sm' : '/brand/narel-mark';
  const layers = depth ?? (em ? 11 : size <= 80 ? 7 : Math.min(25, Math.round(size / 11)));
  const thickness = size * 0.08;
  const step = thickness / (layers - 1);
  const mid = (layers - 1) / 2;

  return (
    <span aria-hidden className={`relative inline-block shrink-0 ${className}`} style={{ width: `${size}${unit}`, height: `${size * 0.9}${unit}`, perspective: em ? `${size * 8}em` : perspective }}>
      <span data-logo-spin className="absolute inset-0 animate-logo-spin will-change-transform [transform-style:preserve-3d]" style={{ animationDuration: `${speed}s` }}>
        {Array.from({ length: layers }, (_, i) => {
          const front = i === layers - 1;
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
              style={{ transform: `translateZ(${(i - mid) * step}${unit})${flip ? ' rotateY(180deg)' : ''}` }}
            />
          ));
        })}
      </span>
    </span>
  );
}
