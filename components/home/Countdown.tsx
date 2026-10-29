'use client';

import { useEffect, useState } from 'react';

/** Cuenta regresiva hasta la medianoche (hora local) — urgencia para el Sector 2x1. */
export function Countdown() {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      setLeft(Math.max(0, end.getTime() - now.getTime()));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const parts =
    left === null
      ? ['--', '--', '--']
      : [left / 3.6e6, (left / 6e4) % 60, (left / 1e3) % 60].map((n) => String(Math.floor(n)).padStart(2, '0'));

  return (
    <div className="flex items-center gap-3 font-grotesk" role="timer" aria-live="off">
      <span className="text-micro uppercase text-silver-400">Termina hoy</span>
      <span className="flex items-center gap-1 font-sync text-lg font-bold tabular-nums md:text-xl">
        {parts.map((p, i) => (
          <span key={i} className="flex items-center gap-1">
            <span className="chrome-border rounded-sm bg-carbon px-2 py-1">{p}</span>
            {i < 2 && <span className="animate-flicker text-silver-500">:</span>}
          </span>
        ))}
      </span>
    </div>
  );
}
