import { TRANSFER_DISCOUNT } from '@/lib/catalog';

const MSGS = [
  'Sector 2x1 activo',
  `${Math.round(TRANSFER_DISCOUNT * 100)}% OFF abonando por transferencia`,
  '2 Baggies x $58.000',
  '2 Bermudas Baggies x $40.000',
  '2 Boxys x $26.000',
  'Envíos a todo el país',
  'Seguinos en IG @narel_local',
];

/** Barra de anuncios siempre visible y en movimiento (marquee CSS, cero JS). */
export function AnnouncementBar() {
  const row = [...MSGS, ...MSGS];
  return (
    <div className="relative z-50 overflow-hidden border-b border-silver-800 bg-void py-2">
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        {[0, 1].map((dup) => (
          <ul key={dup} aria-hidden={dup === 1} className="flex shrink-0 items-center">
            {row.map((m, i) => (
              <li key={i} className="flex items-center gap-6 px-6 font-grotesk text-micro uppercase text-silver-200">
                <span>{m}</span>
                <span className="text-chrome font-gothic text-sm normal-case tracking-normal">✠</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
