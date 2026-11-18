// Piezas visuales del panel. Estética: grafito oscuro + plata, primo de la tienda pero más sobrio.
// Sin animaciones: es una herramienta de trabajo.

export const cls = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ── botones ─────────────────────────────────────────────────
export const btn = {
  /** Acción principal: plata cromada (estático, sin brillo animado). */
  primary:
    'inline-flex items-center justify-center gap-2 rounded-pill bg-chrome-x bg-chrome-wide px-6 py-3 font-grotesk text-[12px] font-bold uppercase tracking-[0.14em] text-void shadow-chrome-inset hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40',
  outline:
    'inline-flex items-center justify-center gap-2 rounded-pill border border-silver-700 px-6 py-3 font-grotesk text-[12px] font-medium uppercase tracking-[0.14em] text-fg hover:border-silver-300 hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40',
  small:
    'inline-flex items-center justify-center gap-1.5 rounded-pill border border-silver-700 px-3.5 py-1.5 font-grotesk text-[11px] uppercase tracking-[0.12em] text-fg hover:border-silver-300 hover:bg-raised disabled:opacity-40',
  link: 'font-grotesk text-sm text-silver-200 underline decoration-silver-600 underline-offset-4 hover:text-fg hover:decoration-silver-300 disabled:opacity-40',
  danger: 'font-grotesk text-sm text-red-400 underline decoration-red-400/30 underline-offset-4 hover:decoration-red-400 disabled:opacity-40',
};

/** Pestañas / filtros tipo píldora (la activa en plata, como los filtros de la tienda pero más chicos). */
export const tabCls = (active: boolean) =>
  cls(
    'inline-flex items-center rounded-pill border px-4 py-2 font-grotesk text-[12px] uppercase tracking-[0.12em]',
    active ? 'border-transparent bg-chrome text-void font-bold shadow-chrome-inset' : 'border-edge text-silver-300 hover:border-silver-500 hover:text-fg',
  );

export const inputCls =
  'w-full rounded-md border border-edge bg-canvas px-4 py-3 font-grotesk text-[15px] text-fg placeholder:text-dim/60 focus:border-silver-400 focus:outline-none disabled:opacity-50';

// ── encabezado de página ───────────────────────────────────
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-5 border-b border-edge pb-7 md:mb-10 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="mb-2 font-grotesk text-micro uppercase text-dim">Narel · panel</p>
        <h1 className="text-chrome font-display text-2xl font-bold uppercase leading-tight md:text-4xl">{title}</h1>
        {subtitle && <div className="mt-3 max-w-2xl font-grotesk text-[15px] leading-relaxed text-dim">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 mt-12 flex items-center justify-between gap-4 first:mt-0">
      <h2 className="flex items-center gap-3 font-display text-sm font-bold uppercase tracking-[0.08em] text-fg md:text-base">
        <span aria-hidden className="h-px w-6 bg-silver-500" />
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cls('rounded-lg border border-edge bg-surface', className)}>{children}</div>;
}

export function StatCard({ value, label, hint, tone }: { value: React.ReactNode; label: string; hint?: string; tone?: 'warn' | 'bad' }) {
  return (
    <div
      className={cls(
        'relative h-full overflow-hidden rounded-lg border bg-surface p-5 md:p-6',
        tone === 'warn' ? 'border-amber-400/40' : tone === 'bad' ? 'border-red-500/40' : 'border-edge',
      )}
    >
      <span aria-hidden className={cls('absolute inset-x-0 top-0 h-px', tone === 'warn' ? 'bg-amber-400/70' : tone === 'bad' ? 'bg-red-500/70' : 'bg-hairline-x')} />
      <p className={cls('font-display text-3xl font-bold leading-none tabular-nums md:text-4xl', tone === 'warn' ? 'text-amber-200' : tone === 'bad' ? 'text-red-300' : 'text-chrome')}>{value}</p>
      <p className="mt-4 font-grotesk text-[14px] font-semibold uppercase tracking-[0.06em]">{label}</p>
      {hint && <p className="mt-1 font-grotesk text-[13px] text-dim">{hint}</p>}
    </div>
  );
}

// ── etiquetas ───────────────────────────────────────────────
const TONES = {
  neutral: 'border border-edge text-silver-200',
  dark: 'bg-chrome text-void font-bold',
  green: 'bg-emerald-400/15 text-emerald-300',
  amber: 'bg-amber-400/15 text-amber-200',
  red: 'bg-red-500/15 text-red-300',
  blue: 'bg-sky-400/15 text-sky-300',
  gray: 'bg-silver-800 text-silver-300',
} as const;
export type Tone = keyof typeof TONES;

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={cls('inline-flex items-center whitespace-nowrap rounded-pill px-2.5 py-0.5 font-grotesk text-[11px] uppercase tracking-[0.08em]', TONES[tone])}>{children}</span>;
}

// ── formularios ─────────────────────────────────────────────
export function Field({ label, hint, children, className }: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={cls('block', className)}>
      <span className="mb-2 block font-grotesk text-micro uppercase text-dim">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block font-grotesk text-[12px] text-dim">{hint}</span>}
    </label>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-edge px-6 py-14 text-center">
      <p className="font-display text-base font-bold uppercase tracking-[0.08em] text-silver-300">{title}</p>
      {children && <div className="mx-auto mt-3 max-w-md font-grotesk text-sm text-dim">{children}</div>}
    </div>
  );
}
