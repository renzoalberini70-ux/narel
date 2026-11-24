import Link from 'next/link';
import { Logo3D } from '@/components/brand/Logo3D';
import { waLink } from '@/lib/catalog';
import { getStorefront } from '@/lib/db';
import { InstagramIcon } from '@/components/ui/InstagramIcon';
import { FooterPayShip } from '@/components/product/PaymentMethods';

export async function Footer() {
  const { settings } = await getStorefront();
  return (
    <footer className="relative overflow-hidden border-t border-silver-800 bg-void">
      <div className="mx-auto flex max-w-[1400px] flex-col items-center px-4 py-16 text-center md:px-8">
        <div className="flex flex-col items-center">
          <Logo3D size={110} speed={10} />
          <p className="mx-auto mt-6 max-w-sm font-grotesk text-sm text-silver-400">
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
          {/* Botón de arrepentimiento: obligatorio y visible (Res. 424/2020) */}
          <Link
            href="/arrepentimiento"
            className="mt-8 font-grotesk text-micro uppercase text-silver-400 underline underline-offset-4 hover:text-bone"
          >
            Botón de arrepentimiento
          </Link>
          <FooterPayShip />
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img aria-hidden src="/brand/narel-wordmark.png" alt="" loading="lazy" decoding="async" className="pointer-events-none mx-auto -mb-2 block w-[92%] max-w-[1300px] select-none opacity-15" />
    </footer>
  );
}
