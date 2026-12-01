import { getStorefront } from '@/lib/db';

/** Barra de anuncios siempre visible y en movimiento (marquee CSS, cero JS). Los textos se editan en el panel. */
export async function AnnouncementBar() {
  const { settings } = await getStorefront();
  const msgs = settings.announcements.filter(Boolean);
  if (msgs.length === 0) return null;
  const row = [...msgs, ...msgs];
  return (
    // alto fijo (--ann-h): el hero del inicio lo usa para ocupar justo el resto de la pantalla
    <div className="relative z-50 flex h-[var(--ann-h)] items-center overflow-hidden border-b border-silver-800 bg-void">
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        {[0, 1].map((dup) => (
          <ul key={dup} aria-hidden={dup === 1} className="flex shrink-0 items-center">
            {row.map((m, i) => (
              <li key={i} className="flex items-center gap-6 px-6 font-grotesk text-micro uppercase text-silver-200">
                <span>{m}</span>
                <span className="text-chrome font-brand uppercase text-sm normal-case tracking-normal">✦</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
