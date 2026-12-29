'use client';

import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { useScroll } from 'framer-motion';

const PITCH = 9; // separación entre dientes
/** Estrella de cuatro puntas del logo NL, centrada en 0,0 (radio 10). */
export const STAR = 'M0 -10 C1.2 -2.6 2.6 -1.2 10 0 C2.6 1.2 1.2 2.6 0 10 C-1.2 2.6 -2.6 1.2 -10 0 C-2.6 -1.2 -1.2 -2.6 0 -10 Z';

/**
 * Tira de fotos tapada por dos telas unidas con un cierre metálico: al scrollear, el carro corre
 * de izquierda a derecha y las telas se separan hasta dejar las fotos a la vista.
 * El dibujo se actualiza directo en el SVG (sin re-render de React) para que siga al scroll sin saltos.
 */
export function ZipperReveal({ photos }: { photos: string[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const cloth = useRef<SVGGElement>(null);
  const teeth = useRef<SVGGElement>(null);
  const slider = useRef<SVGGElement>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  const id = useId();
  // empieza a abrirse cuando asoma la tira y termina cuando está centrada en la pantalla
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start 0.85', 'center 0.5'] });

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!w || !h) return;
    const mid = h / 2;
    const reach = Math.max(w * 0.8, h); // largo del tramo que se está abriendo
    const max = mid + 24;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = (progress: number) => {
      const s = (reduce ? 1 : progress) * (w + reach);
      const gap = (x: number) => {
        const t = Math.min(1, Math.max(0, (s - x) / reach));
        return max * t * t * (3 - 2 * t);
      };
      const line = (side: number, off: number) => {
        let d = '';
        for (let x = 0; x < w + PITCH * 2; x += PITCH * 2) d += `L${x} ${(mid + side * (gap(x) + off)).toFixed(1)}`;
        return d;
      };
      [-1, 1].forEach((side, i) => {
        const g = cloth.current?.children[i];
        if (!g) return;
        const edge = `M${line(side, 6).slice(1)}`;
        const y = side < 0 ? -20 : h + 20;
        g.children[0].setAttribute('d', `M0 ${y}${line(side, -0.5)}L${w + PITCH * 2} ${y}Z`);
        g.children[1].setAttribute('d', edge);
        g.children[2].setAttribute('d', edge);
      });
      const list = teeth.current?.children ?? [];
      for (let i = 0; i < list.length; i++) {
        const x = i * PITCH;
        const side = i % 2 ? 1 : -1;
        const slope = (Math.atan2(gap(x + 1) - gap(x - 1), 2) * 180) / Math.PI;
        list[i].setAttribute('transform', `translate(${x} ${(mid + side * (gap(x) + 3)).toFixed(1)}) rotate(${(side * slope).toFixed(1)})`);
      }
      slider.current?.setAttribute('transform', `translate(${(s + 20).toFixed(1)} ${mid})`);
      if (strip.current) strip.current.style.transform = `scale(${(1.08 - 0.08 * Math.min(1, s / (w + reach))).toFixed(4)})`;
    };

    draw(scrollYProgress.get());
    return scrollYProgress.on('change', draw);
  }, [w, h, scrollYProgress]);

  return (
    <div ref={stage} className="relative h-[clamp(200px,18vw,250px)] overflow-hidden rounded-media bg-void">
      <div ref={strip} className="absolute inset-0 will-change-transform">
        <ul className="flex h-full snap-x gap-2 overflow-x-auto [scrollbar-width:none] md:justify-center [&::-webkit-scrollbar]:hidden">
          {photos.map((src, i) => (
            <li key={src} className="relative h-full w-[52%] shrink-0 snap-start overflow-hidden bg-graphite md:w-auto md:max-w-[24rem] md:flex-1">
              <Image src={src} alt={`Foto ${i + 1} del drop`} fill sizes="(min-width: 768px) 25vw, 52vw" className="object-cover" />
            </li>
          ))}
        </ul>
      </div>

      {/* tapa las fotos hasta que se mide el ancho */}
      {!w && <div className="absolute inset-0 bg-carbon" />}
      {w > 0 && (
        <svg aria-hidden width={w} height={h} className="pointer-events-none absolute inset-0">
          <defs>
            <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset=".46" stopColor="#85878e" />
              <stop offset=".53" stopColor="#f7f7f8" />
              <stop offset="1" stopColor="#6a6c72" />
            </linearGradient>
            {/* trama de la tela */}
            <pattern id={`${id}t`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="6" height="6" fill="#0f0f11" />
              <rect width="2" height="6" fill="#17171a" />
            </pattern>
          </defs>
          <g ref={cloth} fill="none">
            {[0, 1].map((i) => (
              <g key={i}>
                <path fill={`url(#${id}t)`} />
                <path stroke="#26272b" strokeWidth="12" />
                <path stroke="#85878e" strokeWidth="1" strokeDasharray="5 4" transform={`translate(0 ${i ? 8 : -8})`} />
              </g>
            ))}
          </g>
          <g ref={teeth}>
            {Array.from({ length: Math.ceil(w / PITCH) + 1 }, (_, i) => (
              <rect key={i} x={-2.75} y={-6.5} width="5.5" height="13" rx="1.6" fill={`url(#${id}m)`} />
            ))}
          </g>
          <g ref={slider}>
            <path d="M-19 -13 L14 -20 Q20 -20 20 -14 L20 14 Q20 20 14 20 L-19 13 Z" transform="scale(-1 1)" fill={`url(#${id}m)`} stroke="#000" strokeWidth="1.5" />
            <rect x="-11" y="-5" width="20" height="10" rx="5" fill="#0c0c0d" />
            <g className="animate-pull">
              <circle cx="-1" cy="6" r="6" fill="none" stroke="#d9d9dd" strokeWidth="2.5" />
              <path d="M-10 13 H8 L11 60 Q11 68 -1 74 Q-13 68 -13 60 Z" fill={`url(#${id}m)`} stroke="#000" strokeWidth="1.5" />
              <path d={STAR} transform="translate(-1 43)" fill="#000" />
            </g>
          </g>
        </svg>
      )}
    </div>
  );
}
