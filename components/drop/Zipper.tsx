'use client';

import Image from 'next/image';
import { memo, useEffect, useRef } from 'react';

const PITCH = 9; // separación entre dientes
/** Estrella de cuatro puntas del logo NL, centrada en 0,0 (radio 10). */
export const STAR = 'M0 -10 C1.2 -2.6 2.6 -1.2 10 0 C2.6 1.2 1.2 2.6 0 10 C-1.2 2.6 -2.6 1.2 -10 0 C-2.6 -1.2 -1.2 -2.6 0 -10 Z';

const METAL: [number, string][] = [[0, '#ffffff'], [0.46, '#85878e'], [0.53, '#f7f7f8'], [1, '#6a6c72']];

function offscreen(w: number, h: number, dpr: number) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  return [c, g] as const;
}

/** Un diente ya dibujado: en cada cuadro solo se copia (mucho más barato que pintar el degradado). */
function toothSprite(dpr: number) {
  const [c, g] = offscreen(8, 16, dpr);
  const fill = g.createLinearGradient(0, 1.5, 0, 14.5);
  METAL.forEach(([at, color]) => fill.addColorStop(at, color));
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(2.85, 1.5);
  g.arcTo(6.75, 1.5, 6.75, 14.5, 1.6);
  g.arcTo(6.75, 14.5, 1.25, 14.5, 1.6);
  g.arcTo(1.25, 14.5, 1.25, 1.5, 1.6);
  g.arcTo(1.25, 1.5, 6.75, 1.5, 1.6);
  g.fill();
  return c;
}

/** Trama diagonal de la tela. */
function clothTile(dpr: number) {
  const [c, g] = offscreen(8, 8, dpr);
  g.fillStyle = '#0f0f11';
  g.fillRect(0, 0, 8, 8);
  g.strokeStyle = '#17171a';
  g.lineWidth = 2;
  g.beginPath();
  for (const o of [-8, 0, 8]) {
    g.moveTo(o - 2, 10);
    g.lineTo(o + 10, -2);
  }
  g.stroke();
  return c;
}

/** Cuántas columnas (de 6) ocupa cada foto en celular: de a dos por fila; si son impares, la última fila lleva tres. */
function mobileSpan(i: number, n: number) {
  if (n === 1) return 'col-span-6';
  return n % 2 && i >= n - 3 ? 'col-span-2' : 'col-span-3';
}
/** Alto de cada fila en celular: con muchas fotos, filas más bajas para que entren todas en pantalla. */
const rowHeight = (rows: number) => (rows === 1 ? 68 : rows === 2 ? 58 : 46);

/**
 * Fotos tapadas por dos telas unidas con un cierre metálico: al scrollear, el carro corre de izquierda a
 * derecha y las telas se separan. Se ven TODAS las fotos a la vez: en fila en compu, en grilla en celular.
 *
 * Fluidez: telas y dientes van en un solo canvas, el carro se mueve con transform (GPU), nada pasa por React
 * y el movimiento se suaviza cuadro a cuadro, así no salta aunque el celular entregue el scroll a los tirones.
 */
export const ZipperReveal = memo(function ZipperReveal({ photos }: { photos: string[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const rows = Math.max(1, Math.floor(photos.length / 2));

  useEffect(() => {
    const el = stage.current;
    const cv = canvas.current;
    const car = slider.current;
    const g = cv?.getContext('2d');
    if (!el || !cv || !car || !g) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // la compu ya trae scroll suave (Lenis): ahí se suaviza menos para que no quede atrás
    const ease = window.matchMedia('(pointer: coarse)').matches ? 85 : 45;
    let w = 0, h = 0, vh = 0, vw = 0, dpr = 1;
    let tooth: HTMLCanvasElement;
    let cloth: CanvasPattern | null = null;
    let cur = -1; // progreso dibujado (-1 = todavía nada)
    let raf = 0;
    let last = 0;

    // arranca cuando el carro asoma por abajo y termina cuando el cierre llega al centro de la pantalla
    const target = () => {
      if (reduce) return 1;
      const center = el.getBoundingClientRect().top + h / 2;
      return Math.min(1, Math.max(0, (vh * 0.95 - center) / (vh * 0.45)));
    };

    const draw = () => {
      const mid = h / 2;
      const reach = Math.max(w * 0.8, h); // largo del tramo que se está abriendo
      const max = mid + 24;
      const s = cur * (w + reach);
      const gap = (x: number) => {
        const t = Math.min(1, Math.max(0, (s - x) / reach));
        return max * t * t * (3 - 2 * t);
      };
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      car.style.transform = `translate3d(${s + 20}px, ${mid}px, 0)`;
      if (cur >= 1) return;

      const n = Math.ceil(w / PITCH) + 1;
      const gaps = new Float32Array(n + 2);
      for (let i = 0; i < n + 2; i++) gaps[i] = gap((i - 1) * PITCH);

      for (const side of [-1, 1]) {
        const trace = (off: number) => {
          for (let i = 1; i < n + 1; i++) g.lineTo((i - 1) * PITCH, mid + side * (gaps[i] + off));
        };
        const out = side < 0 ? -20 : h + 20;
        g.beginPath();
        g.moveTo(0, out);
        trace(-0.5);
        g.lineTo((n - 1) * PITCH, out);
        g.closePath();
        g.fillStyle = cloth ?? '#0f0f11';
        g.fill();
        // cinta y costura
        g.beginPath();
        trace(6);
        g.strokeStyle = '#26272b';
        g.lineWidth = 12;
        g.stroke();
        g.beginPath();
        trace(14);
        g.setLineDash([5, 4]);
        g.strokeStyle = '#85878e';
        g.lineWidth = 1;
        g.stroke();
        g.setLineDash([]);
      }

      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        const y = mid + side * (gaps[i + 1] + 3);
        if (y < -10 || y > h + 10) continue;
        const a = side * Math.atan2(gaps[i + 2] - gaps[i], PITCH * 2);
        const cos = Math.cos(a) * dpr;
        const sin = Math.sin(a) * dpr;
        g.setTransform(cos, sin, -sin, cos, i * PITCH * dpr, y * dpr);
        g.drawImage(tooth, -4, -8, 8, 16);
      }
    };

    const frame = (now: number) => {
      const to = target();
      const dt = Math.min(64, now - last);
      last = now;
      const next = cur < 0 ? to : cur + (to - cur) * (1 - Math.exp(-dt / ease));
      const settled = Math.abs(to - next) < 0.0006;
      cur = settled ? to : next;
      draw();
      raf = settled ? 0 : requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf || !w) return;
      if (cur >= 0 && Math.abs(target() - cur) < 0.0006) return;
      last = performance.now() - 16;
      raf = requestAnimationFrame(frame);
    };

    const measure = () => {
      // el alto de pantalla se vuelve a medir solo si cambia el ancho: en el celular la barra del
      // navegador aparece y desaparece al scrollear, y eso haría saltar el cierre
      if (window.innerWidth !== vw) {
        vw = window.innerWidth;
        vh = window.innerHeight;
      }
      if (el.clientWidth === w && el.clientHeight === h) return;
      w = el.clientWidth;
      h = el.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      tooth = toothSprite(dpr);
      cloth = g.createPattern(clothTile(dpr), 'repeat');
      cloth?.setTransform(new DOMMatrix().scale(1 / dpr));
      if (cur < 0) cur = target();
      draw();
      cv.style.backgroundColor = 'transparent';
      car.style.visibility = 'visible';
      wake();
    };

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.addEventListener('scroll', wake, { passive: true, capture: true });
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener('scroll', wake, { capture: true });
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <div
      ref={stage}
      style={{ '--alto': `${rows * rowHeight(rows)}vw` } as React.CSSProperties}
      className="relative h-[var(--alto)] overflow-hidden bg-void sm:h-[clamp(200px,18vw,250px)] sm:rounded-media"
    >
      <ul className="absolute inset-0 grid auto-rows-fr grid-cols-6 gap-1 sm:flex sm:justify-center sm:gap-2">
        {photos.map((src, i) => (
          <li key={src} className={`relative overflow-hidden bg-graphite ${mobileSpan(i, photos.length)} sm:max-w-[24rem] sm:flex-1`}>
            <Image src={src} alt={`Foto ${i + 1} del drop`} fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover" />
          </li>
        ))}
      </ul>

      {/* el fondo tapa las fotos hasta que se dibuja la tela */}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full bg-carbon" />

      <div ref={slider} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 h-0 w-0 will-change-transform">
        <svg width="44" height="44" viewBox="-22 -22 44 44" className="absolute -left-[22px] -top-[22px]">
          <defs>
            <linearGradient id="zip-metal" x1="0" y1="0" x2="0" y2="1">
              {METAL.map(([at, color]) => (
                <stop key={at} offset={at} stopColor={color} />
              ))}
            </linearGradient>
          </defs>
          <path d="M19 -13 L-14 -20 Q-20 -20 -20 -14 L-20 14 Q-20 20 -14 20 L19 13 Z" fill="url(#zip-metal)" stroke="#000" strokeWidth="1.5" />
          <rect x="-11" y="-5" width="20" height="10" rx="5" fill="#0c0c0d" />
        </svg>
        <svg width="28" height="78" viewBox="-15 -2 28 78" className="absolute -left-[15px] -top-[2px] origin-[14px_8px] animate-pull">
          <circle cx="-1" cy="6" r="6" fill="none" stroke="#d9d9dd" strokeWidth="2.5" />
          <path d="M-10 13 H8 L11 60 Q11 68 -1 74 Q-13 68 -13 60 Z" fill="url(#zip-metal)" stroke="#000" strokeWidth="1.5" />
          <path d={STAR} transform="translate(-1 43)" fill="#000" />
        </svg>
      </div>
    </div>
  );
});
