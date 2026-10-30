'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Reproduce varios videos en cadena (sin audio, inline) y cuando termina uno pasa al siguiente
 * con fundido. Barras de progreso estilo historias de Instagram (clickeables).
 * Se pausa sola cuando sale de pantalla para no gastar batería/datos.
 * Puede ser controlado (index + onIndexChange) para sincronizar con miniaturas.
 */
export function VideoCycler({
  sources,
  posters = [],
  index: controlled,
  onIndexChange,
  showBars = true,
  interactiveBars = false,
  className = '',
  label,
}: {
  sources: string[];
  posters?: string[];
  index?: number;
  onIndexChange?: (i: number) => void;
  showBars?: boolean;
  /** Barras clickeables (no usar dentro de un <a>). */
  interactiveBars?: boolean;
  className?: string;
  label?: string;
}) {
  const [inner, setInner] = useState(0);
  const index = controlled ?? inner;
  const setIndex = (i: number) => {
    setInner(i);
    onIndexChange?.(i);
  };

  const wrap = useRef<HTMLDivElement>(null);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [near, setNear] = useState(false); // cerca de la pantalla → recién ahí se descarga el video
  const [blocked, setBlocked] = useState(false); // autoplay bloqueado (ahorro de batería, etc.)

  // play/pause según visibilidad
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') return setVisible(true);
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      if (e.isIntersecting) setNear(true);
    }, { threshold: 0.1, rootMargin: '300px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // sólo el video actual reproduce; los demás vuelven a 0
  useEffect(() => {
    vids.current.forEach((v, i) => {
      if (!v) return;
      if (i === index && visible) {
        // iOS/Android sólo permiten autoplay si el video está silenciado de verdad (propiedad, no sólo atributo)
        v.muted = true;
        v.defaultMuted = true;
        const p = v.play();
        if (p) p.then(() => setBlocked(false)).catch(() => setBlocked(true));
      } else {
        v.pause();
        if (i !== index) v.currentTime = 0;
      }
    });
    setProgress(0);
  }, [index, visible]);

  const next = () => setIndex((index + 1) % sources.length);

  return (
    <div ref={wrap} className={`absolute inset-0 ${className}`} aria-label={label}>
      {/* portada de respaldo: siempre hay imagen aunque el video tarde o esté bloqueado */}
      {posters[index] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={posters[index]} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {sources.map((src, i) => (
        <video
          key={src}
          ref={(el) => {
            vids.current[i] = el;
            if (el) {
              // React no escribe `muted` en el HTML del servidor: lo forzamos para que el celular deje reproducir
              el.muted = true;
              el.defaultMuted = true;
              el.setAttribute('muted', '');
              el.setAttribute('playsinline', '');
              el.setAttribute('webkit-playsinline', '');
            }
          }}
          src={src}
          poster={posters[i]}
          muted
          playsInline
          autoPlay={i === 0 && near}
          disablePictureInPicture
          // no se descarga nada hasta que el video está por entrar en pantalla
          preload={!near ? 'none' : i === index ? 'auto' : 'metadata'}
          // un solo video → loop; varios → al terminar pasa al siguiente
          loop={sources.length === 1}
          onEnded={next}
          onTimeUpdate={(e) => {
            if (i !== index) return;
            const v = e.currentTarget;
            if (v.duration) setProgress(v.currentTime / v.duration);
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-silk ${
            i === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {blocked && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const v = vids.current[index];
            if (v) {
              v.muted = true;
              v.play().then(() => setBlocked(false)).catch(() => {});
            }
          }}
          className="absolute inset-0 z-10 grid place-items-center"
          aria-label="Reproducir video"
        >
          <span className="grid h-16 w-16 place-items-center rounded-full bg-void/70 text-2xl text-bone">▶</span>
        </button>
      )}

      {showBars && sources.length > 1 && (
        <div className="absolute inset-x-3 top-3 z-20 flex gap-1.5">
          {sources.map((src, i) => {
            const fill = (
              <span
                className="absolute inset-y-0 left-0 bg-bone"
                style={{ width: i < index ? '100%' : i === index ? `${progress * 100}%` : '0%' }}
              />
            );
            const cls = 'relative h-[3px] flex-1 overflow-hidden rounded-pill bg-bone/25';
            return interactiveBars ? (
              <button key={src} type="button" aria-label={`Video ${i + 1}`} onClick={() => setIndex(i)} className={cls}>
                {fill}
              </button>
            ) : (
              <span key={src} aria-hidden className={cls}>
                {fill}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
