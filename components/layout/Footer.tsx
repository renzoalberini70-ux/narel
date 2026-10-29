import { Logo3D } from '@/components/brand/Logo3D';
import { PaymentMethods } from '@/components/product/PaymentMethods';
import { WHATSAPP_DISPLAY, waLink } from '@/lib/catalog';

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-silver-800 bg-void">
      <div className="mx-auto grid max-w-[1400px] gap-12 px-4 py-16 md:grid-cols-[1.2fr_1.4fr_1fr] md:px-8">
        <div>
          <Logo3D size={110} speed={10} />
          <p className="mt-6 max-w-sm font-grotesk text-sm text-silver-400">
            Urban clothing. Baggies, hoodies y camperas con bordado y estampa propia.
          </p>
          <a
            href={waLink('¡Hola Narel! Quería hacer una consulta.')}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 rounded-pill border border-silver-700 px-4 py-2 font-grotesk text-label uppercase hover:border-bone"
          >
            WhatsApp · {WHATSAPP_DISPLAY}
          </a>
        </div>
        <div>
          <p className="mb-4 font-grotesk text-micro uppercase text-silver-600">Medios de pago</p>
          <PaymentMethods />
        </div>
        <form className="font-grotesk">
          <p className="mb-4 text-micro uppercase text-silver-600">Narel Club</p>
          <label htmlFor="nl-mail" className="sr-only">Email</label>
          <div className="flex border-b border-silver-500 focus-within:border-bone">
            <input id="nl-mail" type="email" placeholder="TU EMAIL" className="w-full bg-transparent py-3 text-label uppercase placeholder:text-silver-600 focus:outline-none" />
            <button type="submit" className="text-label uppercase text-silver-200 hover:text-bone">Entrar</button>
          </div>
        </form>
      </div>
      <p aria-hidden className="text-chrome pointer-events-none -mb-[0.18em] select-none text-center font-gothic text-mega opacity-20">
        Narel
      </p>
    </footer>
  );
}
