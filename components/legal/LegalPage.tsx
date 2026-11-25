import Link from 'next/link';
import { BUSINESS } from '@/lib/business';

/** Molde de las páginas legales (cambios, términos, privacidad). */
export function LegalPage({ kicker, title, updated, children }: { kicker: string; title: string; updated: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 md:py-24">
      <p className="font-grotesk text-micro uppercase text-silver-500">{kicker}</p>
      <h1 className="text-chrome mt-3 font-brand uppercase text-5xl md:text-7xl">{title}</h1>
      <p className="mt-3 font-grotesk text-micro uppercase text-silver-600">Última actualización: {updated}</p>
      <div className="legal mt-10 space-y-8 font-grotesk text-sm leading-relaxed text-silver-300">{children}</div>
      <nav aria-label="Otras políticas" className="mt-14 flex flex-wrap gap-x-6 gap-y-2 border-t border-silver-900 pt-6 font-grotesk text-micro uppercase text-silver-400">
        <Link href="/cambios" className="underline-offset-4 hover:text-bone hover:underline">Cambios y devoluciones</Link>
        <Link href="/terminos" className="underline-offset-4 hover:text-bone hover:underline">Términos y condiciones</Link>
        <Link href="/privacidad" className="underline-offset-4 hover:text-bone hover:underline">Privacidad</Link>
        <Link href="/arrepentimiento" className="underline-offset-4 hover:text-bone hover:underline">Botón de arrepentimiento</Link>
      </nav>
    </section>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-sync text-base font-bold uppercase text-bone">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}

/** Bloque con los datos del vendedor. */
export function SellerData() {
  return (
    <ul className="space-y-1">
      <li>Titular: <strong className="text-bone">{BUSINESS.legalName}</strong></li>
      <li>CUIT: {BUSINESS.cuit} · {BUSINESS.ivaCondition}</li>
      <li>Domicilio: {BUSINESS.fiscalAddress}</li>
      <li>
        Mail: <a href={`mailto:${BUSINESS.email}`} className="text-bone underline underline-offset-4">{BUSINESS.email}</a>
      </li>
    </ul>
  );
}
