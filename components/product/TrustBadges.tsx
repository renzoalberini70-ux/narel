import Link from 'next/link';

/** Garantías de la compra (ficha de producto). */
export function TrustBadges() {
  return (
    <ul className="space-y-4">
      <li className="flex gap-3">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 h-5 w-5 shrink-0 text-bone" aria-hidden>
          <rect x="5" y="11" width="14" height="10" rx="1.5" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        <div>
          <p className="font-grotesk text-sm font-semibold text-bone">Compra protegida</p>
          <p className="mt-0.5 font-grotesk text-[13px] text-silver-400">Tus datos cuidados durante toda la compra.</p>
        </div>
      </li>
      <li className="flex gap-3">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 h-5 w-5 shrink-0 text-bone" aria-hidden>
          <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
          <path d="M4 4v4h4" />
          <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
          <path d="M20 20v-4h-4" />
        </svg>
        <div>
          <p className="font-grotesk text-sm font-semibold text-bone">Cambios y devoluciones</p>
          <p className="mt-0.5 font-grotesk text-[13px] text-silver-400">
            Si no te gusta, podés cambiarlo por otro o devolverlo.{' '}
            <Link href="/cambios" className="underline underline-offset-4 hover:text-bone">Ver política</Link>
          </p>
        </div>
      </li>
    </ul>
  );
}
