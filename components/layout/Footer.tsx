import Link from 'next/link';
import { Logo3D } from '@/components/brand/Logo3D';
import { TATTOO_INSTAGRAM_HANDLE, TATTOO_INSTAGRAM_URL, waLink } from '@/lib/catalog';
import { BUSINESS } from '@/lib/business';
import { getStorefront } from '@/lib/db';
import { InstagramIcon } from '@/components/ui/InstagramIcon';
import { FooterPayShip } from '@/components/product/PaymentMethods';
import { FooterReveal } from './FooterReveal';

function GmailIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z" />
    </svg>
  );
}

export async function Footer() {
  const { settings } = await getStorefront();
  // "hoja que se abre": sube por encima de la sección anterior (ver FooterReveal). z-10 para taparla; el header (z-50) sigue arriba
  return (
    <FooterReveal className="relative z-10 overflow-hidden border-t border-silver-800 bg-void motion-safe:rounded-t-2xl motion-safe:shadow-[0_-20px_60px_rgba(0,0,0,0.65)] md:motion-safe:rounded-t-[28px]">
      <div className="mx-auto flex max-w-[1400px] flex-col items-center px-4 py-16 text-center md:px-8">
        <div className="flex flex-col items-center">
          <p className="mx-auto max-w-sm font-grotesk text-sm text-silver-400">
            Urban clothing. Baggies, hoodies y camperas con bordado y estampa propia.
          </p>
          <a
            href={waLink('¡Hola Narel! Quería hacer una consulta.', settings.whatsappNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 rounded-pill border border-silver-700 px-4 py-2 font-grotesk text-label uppercase hover:border-bone"
          >
            WhatsApp · {settings.whatsappDisplay}
          </a>
          <a
            href={settings.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-pill border border-silver-700 px-4 py-2 font-grotesk text-label uppercase hover:border-bone"
          >
            <InstagramIcon className="h-4 w-4" /> {settings.instagramHandle}
          </a>
          <a
            href={TATTOO_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-pill border border-silver-700 px-4 py-2 font-grotesk text-label uppercase hover:border-bone"
          >
            <InstagramIcon className="h-4 w-4" /> Tattoo &amp; piercing · {TATTOO_INSTAGRAM_HANDLE}
          </a>
          {/* abre Gmail con un mail nuevo ya dirigido al local */}
          <a
            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(BUSINESS.email)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-pill border border-silver-700 px-4 py-2 font-grotesk text-label uppercase hover:border-bone"
          >
            <GmailIcon className="h-4 w-4" /> {BUSINESS.email}
          </a>
          <nav aria-label="Políticas" className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 font-grotesk text-micro uppercase text-silver-400">
            {/* Botón de arrepentimiento: obligatorio y visible (Res. 424/2020) */}
            <Link href="/arrepentimiento" className="text-bone underline underline-offset-4 hover:text-silver-200">
              Botón de arrepentimiento
            </Link>
            <Link href="/cambios" className="underline-offset-4 hover:text-bone hover:underline">Cambios y devoluciones</Link>
            <Link href="/terminos" className="underline-offset-4 hover:text-bone hover:underline">Términos y condiciones</Link>
            <Link href="/privacidad" className="underline-offset-4 hover:text-bone hover:underline">Privacidad</Link>
          </nav>
          <FooterPayShip />
          {/* Los datos del vendedor están en /terminos y /privacidad. El QR de Data Fiscal va acá cuando esté. */}
          {BUSINESS.dataFiscal && (
            <a href={BUSINESS.dataFiscal.href} target="_blank" rel="noopener noreferrer" aria-label="Data Fiscal (ARCA)" className="mt-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={BUSINESS.dataFiscal.qr} alt="QR Data Fiscal" width={56} height={76} loading="lazy" />
            </a>
          )}
          {/* NL 3D flotante, mismo giro que el de la barra de arriba */}
          <Logo3D size={110} className="mt-12" />
        </div>
      </div>
    </FooterReveal>
  );
}
