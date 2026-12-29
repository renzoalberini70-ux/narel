'use client';

import { useEffect, useState } from 'react';
import { Logo3D } from '@/components/brand/Logo3D';
import type { DropClockConfig } from '@/lib/drop-clock';
import { scrollToSection } from '@/lib/scroll';
import { STAR, ZipperReveal } from './Zipper';

const UNITS = ['Días', 'Horas', 'Min', 'Seg'];

const dateFmt = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const showDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${dateFmt.format(d)} hs`;
};

/** Título + logo NL girando en la misma línea, cronómetro de tambores y las fotos del drop detrás de un cierre. Se configura en el panel → Destacados. */
export function DropClock({ config, preview = false }: { config: DropClockConfig; preview?: boolean }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const end = Date.parse(config.endsAt);
  const left = now === null || Number.isNaN(end) ? null : Math.max(0, Math.ceil((end - now) / 1000));
  const done = left === 0;
  const values =
    left === null
      ? ['--', '--', '--', '--']
      : [left / 86400, (left / 3600) % 24, (left / 60) % 60, left % 60].map((n) => String(Math.min(99, Math.floor(n))).padStart(2, '0'));

  const title = done ? config.doneTitle : config.title;

  return (
    <section id="reloj-drop" aria-labelledby="reloj-drop-title" className={`relative overflow-hidden border-t border-silver-900 bg-ink ${preview ? 'py-6' : 'py-8 md:py-10'}`}>
      <div className="mx-auto max-w-[1400px] px-4 md:px-8">
        <div className="[container-type:inline-size]">
          {/* el tamaño sale del largo del texto: título y logo entran siempre en una sola línea */}
          <h2
            id="reloj-drop-title"
            className="flex items-baseline justify-center whitespace-nowrap font-brand uppercase leading-[1.15]"
            style={{ fontSize: `min(${(100 / (title.length * 0.66 + 1.15)).toFixed(2)}cqw, 3.25rem)` }}
          >
            <span className="text-chrome text-chrome--animated">{title}</span>
            <span className="ml-[0.24em] inline-block animate-float-em">
              <Logo3D size={0.84} unit="em" depth={4} />
            </span>
          </h2>

          <div role="timer" className="mt-3 md:mt-4">
            <span className="sr-only">
              {left === null ? '' : done ? 'El drop está abierto' : `Faltan ${values[0]} días, ${values[1]} horas y ${values[2]} minutos`}
            </span>
            <div aria-hidden className="flex items-start justify-center font-sync text-[min(9.8cqw,2.9rem)] font-bold leading-none">
              {UNITS.map((u, i) => (
                <div key={u} className="flex items-start">
                  {i > 0 && (
                    <svg viewBox="-10 -10 20 20" className="mx-[0.12em] mt-[0.37em] h-[0.36em] w-[0.36em] fill-silver-500">
                      <path d={STAR} />
                    </svg>
                  )}
                  <div>
                    <div className="flex [perspective:5em]">
                      {values[i].split('').map((d, j) => (
                        <Digit key={j} value={d} />
                      ))}
                    </div>
                    <span className="mt-1 block text-center font-grotesk text-[10px] font-normal uppercase tracking-[0.16em] text-silver-400">{u}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center gap-3 text-center font-grotesk text-sm text-silver-300">
          {config.note && <p className="max-w-xl">{config.note}</p>}
          {done ? (
            <button
              type="button"
              onClick={() => scrollToSection('catalogo')}
              className="rounded-pill bg-bone px-6 py-3 font-grotesk text-label font-bold uppercase text-void transition-transform hover:-translate-y-0.5"
            >
              Ver catálogo
            </button>
          ) : (
            <p>
              Abre el <time dateTime={config.endsAt} className="font-bold text-bone">{showDate(config.endsAt)}</time>
            </p>
          )}
        </div>

        {config.photos.length > 0 && (
          <div className="-mx-4 mt-6 sm:mx-0">
            <ZipperReveal photos={config.photos} />
          </div>
        )}
      </div>
    </section>
  );
}

/** Un dígito en un tambor: el anterior rueda hacia arriba y entra el nuevo desde abajo. */
function Digit({ value }: { value: string }) {
  const [pair, setPair] = useState({ cur: value, prev: '' });
  if (pair.cur !== value) setPair({ cur: value, prev: pair.cur });

  return (
    <span className="relative block h-[1.1em] w-[0.96em] overflow-hidden text-center leading-[1.1]">
      {pair.prev && (
        <span key={`out-${pair.prev}-${pair.cur}`} className="text-chrome absolute inset-0 animate-drum-out [filter:none]">{pair.prev}</span>
      )}
      <span key={`in-${pair.cur}`} className={`text-chrome absolute inset-0 [filter:none] ${pair.prev ? 'animate-drum-in' : ''}`}>{pair.cur}</span>
    </span>
  );
}
