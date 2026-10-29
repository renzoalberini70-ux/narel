'use client';

/**
 * Logo NL en 3D real con CSS (sin librerías):
 * capas del PNG apiladas en Z dan espesor de metal ("extrusión") y el bloque gira en Y
 * de forma continua con un leve balanceo en X. Cada capa existe dos veces (una mirando
 * al frente y otra hacia atrás, ambas con backface oculto) para que el logo se lea
 * correcto y sin fantasmas desde cualquier ángulo. Las capas internas se oscurecen → canto del cromo.
 */
export function Logo3D({ size = 48, depth = 9, speed = 7, className = '' }: { size?: number; depth?: number; speed?: number; className?: string }) {
  const src = size <= 80 ? '/brand/narel-mark-sm.png' : '/brand/narel-mark.png';
  const step = size / 90; // espesor proporcional al tamaño

  const layers = Array.from({ length: depth }, (_, i) => {
    const z = (i - (depth - 1) / 2) * step;
    const edge = i === 0 || i === depth - 1;
    return { z, edge, shade: edge ? 1 : 0.32 + (Math.abs(i - (depth - 1) / 2) / depth) * 0.5 };
  });

  return (
    <span aria-hidden className={`relative inline-block shrink-0 [perspective:600px] ${className}`} style={{ width: size, height: size * 0.9 }}>
      <span className="absolute inset-0 animate-logo-spin [transform-style:preserve-3d]" style={{ animationDuration: `${speed}s` }}>
        {layers.flatMap(({ z, edge, shade }, i) =>
          [false, true].map((back) => {
            // la cara frontal solo en la capa más adelante; la trasera solo en la más atrás
            const isFace = edge && ((back && i === 0) || (!back && i === depth - 1));
            if (edge && !isFace) return null;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${i}-${back}`}
                src={src}
                alt=""
                draggable={false}
                className="absolute inset-0 h-full w-full select-none object-contain"
                style={{
                  transform: `translateZ(${z}px)${back ? ' rotateY(180deg)' : ''}`,
                  filter: `brightness(${shade})${isFace ? ' drop-shadow(0 0 6px rgba(236,236,238,0.35))' : ''}`,
                  backfaceVisibility: 'hidden',
                }}
              />
            );
          }),
        )}
      </span>
    </span>
  );
}
