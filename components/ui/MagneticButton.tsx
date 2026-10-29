'use client';

import { motion } from 'framer-motion';
import { useMagnetic } from '@/hooks/useMagnetic';

type Props = {
  children: React.ReactNode;
  variant?: 'chrome' | 'ghost';
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  ariaLabel?: string;
};

/** Botón pill con atracción magnética + barrido de brillo cromado. */
export function MagneticButton({
  children,
  variant = 'chrome',
  className = '',
  onClick,
  type = 'button',
  disabled,
  ariaLabel,
}: Props) {
  const { ref, x, y, onPointerMove, onPointerLeave } = useMagnetic<HTMLButtonElement>(0.35);

  const base =
    'group relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-pill px-7 py-4 font-grotesk text-label font-medium uppercase transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-40';
  const styles =
    variant === 'chrome'
      ? 'bg-chrome-x bg-chrome-wide text-void shadow-chrome-inset hover:animate-chrome-pan'
      : 'border border-silver-300/40 text-bone hover:border-bone hover:bg-bone hover:text-void';

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={{ x, y }}
      whileTap={{ scale: 0.95 }}
      className={`${base} ${styles} ${className}`}
    >
      {/* barrido de luz */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-sheen group-hover:animate-sweep"
      />
      <span className="relative z-10 inline-flex items-center gap-3">{children}</span>
    </motion.button>
  );
}
