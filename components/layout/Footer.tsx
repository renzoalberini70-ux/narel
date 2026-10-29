import Image from 'next/image';

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-silver-800 bg-void">
      <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-16 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div>
          <Image src="/brand/narel-mark.png" alt="Narel" width={120} height={108} className="h-24 w-auto" />
          <p className="mt-6 max-w-sm font-grotesk text-sm text-silver-400">
            Urban clothing. Baggies, hoodies y camperas con bordado y estampa propia.
          </p>
        </div>
        <div className="font-grotesk text-label uppercase text-silver-300">
          <p className="mb-4 text-micro text-silver-600">Medios de pago</p>
          <ul className="space-y-2">
            <li>Efectivo / Transferencia — mejor precio</li>
            <li>Tarjetas de crédito y débito</li>
          </ul>
        </div>
        <form className="font-grotesk">
          <p className="mb-4 text-micro uppercase text-silver-600">Narel Club</p>
          <label htmlFor="nl-mail" className="sr-only">Email</label>
          <div className="flex border-b border-silver-500 focus-within:border-bone">
            <input
              id="nl-mail"
              type="email"
              placeholder="TU EMAIL"
              className="w-full bg-transparent py-3 text-label uppercase placeholder:text-silver-600 focus:outline-none"
            />
            <button type="submit" className="text-label uppercase text-silver-200 hover:text-bone">Entrar</button>
          </div>
        </form>
      </div>
      <p
        aria-hidden
        className="text-chrome pointer-events-none select-none text-center font-gothic text-mega opacity-20 -mb-[0.18em]"
      >
        Narel
      </p>
    </footer>
  );
}
