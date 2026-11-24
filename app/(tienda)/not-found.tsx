import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-chrome font-sync text-mega font-bold">404</p>
      <p className="font-brand uppercase text-4xl text-silver-300">Acá no hay nada</p>
      <Link href="/" className="rounded-pill bg-bone px-6 py-3 font-grotesk text-label uppercase text-void">
        Volver a la tienda
      </Link>
    </section>
  );
}
