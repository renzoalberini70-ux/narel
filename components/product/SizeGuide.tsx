'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { lockScroll } from '@/lib/scroll';
import { EASE_BRUTAL } from '@/lib/motion';

export type SizeMeasures = { size: string; rows: { label: string; value: string }[] };

const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '2XL', '3XL', '4XL'];
const NUM = /^[\d.,]+\s*(cm)?$/i;

/** "TALLE 42", "TALLE 34 (Militar)", "(38)", "Remera Slim Fit talle M", "Remera Slim Fit L" → el talle; si no es un encabezado de talle, null. */
function sizeOf(line: string): string | null {
  if (line.includes(':')) return null;
  const talle = line.match(/talle\s+([\w.]+)/i);
  if (talle) return talle[1].toUpperCase();
  const paren = line.match(/^\(\s*([\w.]+)\s*\)$/);
  if (paren) return paren[1].toUpperCase();
  const last = line.split(/\s+/).pop()!.toUpperCase();
  if (LETTERS.includes(last)) return last;
  return null;
}

/** "33cm" / "40,5" → "33 cm" / "40,5 cm". */
function cleanValue(v: string) {
  const t = v.trim();
  if (!NUM.test(t)) return t;
  return `${t.replace(/\s*cm$/i, '')} cm`;
}

function sizeRank(s: string) {
  const n = parseFloat(s.replace(',', '.'));
  if (!Number.isNaN(n)) return n;
  const i = LETTERS.indexOf(s);
  return i === -1 ? 1e6 : 1e5 + i;
}

/**
 * Separa los "detalles" de una prenda en medidas por talle (lo que se cargó como
 * "TALLE S / Largo: 68 cm / …") y el resto de los detalles. Tolera los formatos que
 * hay cargados: valor en el mismo renglón o en el siguiente ("Ancho cintura:" + "40,5").
 */
export function parseMeasures(details: string[] = []): { measures: SizeMeasures[]; rest: string[] } {
  const lines = details.map((d) => d.trim()).filter(Boolean);
  const measures: SizeMeasures[] = [];
  const rest: string[] = [];
  let cur: SizeMeasures | null = null;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    // "Ancho cintura:" seguido de "40,5" en el renglón de abajo
    if (/:\s*$/.test(line) && i + 1 < lines.length && NUM.test(lines[i + 1])) line = `${line} ${lines[++i]}`;

    const size = sizeOf(line);
    if (size) {
      cur = measures.find((m) => m.size === size) ?? null;
      if (!cur) measures.push((cur = { size, rows: [] }));
      continue;
    }
    const colon = line.indexOf(':');
    if (cur && colon > 0) {
      cur.rows.push({ label: line.slice(0, colon).trim(), value: cleanValue(line.slice(colon + 1)) });
    } else {
      rest.push(line);
    }
  }

  const filled = measures.filter((m) => m.rows.length > 0).sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
  return { measures: filled, rest };
}

/** Botón "Ver medidas" + panel con las medidas de cada talle. */
export function SizeGuide({ name, measures, initial }: { name: string; measures: SizeMeasures[]; initial?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [size, setSize] = useState(measures[0]?.size);
  useEffect(() => setMounted(true), []);

  // al abrir, arranca en el talle que el cliente ya eligió (si tiene medidas)
  const openGuide = () => {
    const pick = initial && measures.find((m) => m.size === initial.toUpperCase());
    if (pick) setSize(pick.size);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    lockScroll(true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      lockScroll(false);
    };
  }, [open]);

  const current = measures.find((m) => m.size === size) ?? measures[0];

  return (
    <>
      <button
        type="button"
        onClick={openGuide}
        className="mt-5 flex w-full items-center justify-between gap-3 rounded-sm border border-silver-700 px-4 py-3.5 font-grotesk text-label uppercase text-bone transition-colors hover:border-bone"
      >
        <span className="flex items-center gap-3">
          <RulerIcon className="h-5 w-5 text-silver-400" />
          Ver medidas
        </span>
        <span className="text-silver-500">{measures.map((m) => m.size).join(' · ')}</span>
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <>
                <motion.div key="sg-scrim" className="fixed inset-0 z-[80] bg-void/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
                <motion.aside
                  key="sg-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="sg-title"
                  className="fixed inset-y-0 right-0 z-[90] flex w-full max-w-md flex-col border-l border-silver-700 bg-void"
                  initial={{ x: '100%' }}
                  animate={{ x: '0%' }}
                  exit={{ x: '100%' }}
                  transition={{ duration: 0.6, ease: EASE_BRUTAL }}
                >
                  <header className="flex items-start justify-between gap-4 border-b border-silver-800 px-5 py-4">
                    <div>
                      <h2 id="sg-title" className="text-chrome font-brand text-xl uppercase md:text-2xl">Medidas</h2>
                      <p className="mt-1 font-grotesk text-micro uppercase text-silver-500">{name}</p>
                    </div>
                    <button onClick={() => setOpen(false)} aria-label="Cerrar" className="font-grotesk text-2xl leading-none text-silver-300 hover:text-bone">
                      ×
                    </button>
                  </header>

                  <div data-lenis-prevent className="flex-1 overflow-y-auto px-5 py-5">
                    <p className="mb-3 font-grotesk text-micro uppercase text-silver-500">Talle</p>
                    <div role="tablist" className="flex flex-wrap gap-2">
                      {measures.map((m) => (
                        <button
                          key={m.size}
                          role="tab"
                          aria-selected={m.size === current.size}
                          onClick={() => setSize(m.size)}
                          className={`min-w-[3rem] rounded-pill border px-4 py-2 font-grotesk text-sm font-bold uppercase tabular-nums transition-colors ${
                            m.size === current.size ? 'border-bone bg-bone text-void' : 'border-silver-700 text-silver-300 hover:border-bone hover:text-bone'
                          }`}
                        >
                          {m.size}
                        </button>
                      ))}
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      <motion.dl
                        key={current.size}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="mt-6 divide-y divide-silver-800 border-y border-silver-800"
                      >
                        {current.rows.map((r, i) => (
                          <div key={`${r.label}-${i}`} className="flex items-baseline justify-between gap-4 py-3">
                            <dt className="font-grotesk text-sm text-silver-300">{r.label}</dt>
                            <dd className="shrink-0 font-grotesk text-sm font-bold tabular-nums text-bone">{r.value}</dd>
                          </div>
                        ))}
                      </motion.dl>
                    </AnimatePresence>
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

function RulerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="2" y="7" width="20" height="10" rx="1.5" />
      <path d="M6 7v3M10 7v4M14 7v3M18 7v4" />
    </svg>
  );
}
