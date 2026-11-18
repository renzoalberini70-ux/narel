// Piezas visuales del panel. Sin animaciones: es una herramienta de trabajo.

export const cls = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ── botones ─────────────────────────────────────────────────
export const btn = {
  primary:
    'inline-flex items-center justify-center gap-2 bg-coal px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-paper hover:bg-black disabled:cursor-not-allowed disabled:opacity-50',
  outline:
    'inline-flex items-center justify-center gap-2 border border-coal/25 bg-white px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-coal hover:border-coal disabled:cursor-not-allowed disabled:opacity-50',
  small:
    'inline-flex items-center justify-center gap-1.5 border border-coal/20 bg-white px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-coal hover:border-coal disabled:opacity-50',
  link: 'font-grotesk text-sm text-coal underline decoration-coal/30 underline-offset-4 hover:decoration-coal disabled:opacity-50',
  danger: 'font-grotesk text-sm text-red-700 underline decoration-red-700/30 underline-offset-4 hover:decoration-red-700 disabled:opacity-50',
};

export const inputCls =
  'w-full border border-line bg-white px-4 py-3 font-grotesk text-[15px] text-coal placeholder:text-mute/70 focus:border-coal focus:outline-none disabled:bg-sand/40';

// ── encabezado de página ───────────────────────────────────
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="font-display text-5xl uppercase leading-none tracking-tight md:text-7xl">{title}</h1>
        {subtitle && <div className="mt-3 max-w-2xl font-grotesk text-[15px] text-mute">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 mt-10 flex items-end justify-between gap-4 border-b border-line pb-3 first:mt-0">
      <h2 className="font-display text-2xl uppercase leading-none md:text-3xl">{children}</h2>
      {aside}
    </div>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cls('border border-line bg-white', className)}>{children}</div>;
}

export function StatCard({ value, label, hint, tone }: { value: React.ReactNode; label: string; hint?: string; tone?: 'warn' | 'bad' }) {
  return (
    <div className={cls('bg-sand p-5 md:p-6', tone === 'warn' && 'bg-amber-100', tone === 'bad' && 'bg-red-100')}>
      <p className="font-display text-4xl leading-none md:text-5xl">{value}</p>
      <p className="mt-3 font-grotesk text-[15px] font-semibold">{label}</p>
      {hint && <p className="mt-1 font-grotesk text-[13px] text-mute">{hint}</p>}
    </div>
  );
}

// ── etiquetas ───────────────────────────────────────────────
const TONES = {
  neutral: 'border border-line bg-white text-coal',
  dark: 'bg-coal text-paper',
  green: 'bg-emerald-100 text-emerald-900',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-800',
  blue: 'bg-sky-100 text-sky-900',
  gray: 'bg-neutral-500 text-white',
} as const;
export type Tone = keyof typeof TONES;

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={cls('inline-flex items-center whitespace-nowrap px-2 py-0.5 font-mono text-[11px]', TONES[tone])}>{children}</span>;
}

// ── formularios ─────────────────────────────────────────────
export function Field({ label, hint, children, className }: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={cls('block', className)}>
      <span className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-mute">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block font-grotesk text-[12px] text-mute">{hint}</span>}
    </label>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="border border-dashed border-coal/25 px-6 py-14 text-center">
      <p className="font-display text-2xl uppercase">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md font-grotesk text-sm text-mute">{children}</div>}
    </div>
  );
}
