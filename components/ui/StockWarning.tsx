/** Recuadro rojo con el símbolo de peligro. */
export function RedNotice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="note" className="flex items-start gap-3 border border-red-500 bg-red-500/10 px-3 py-3 font-grotesk text-red-500">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 shrink-0" aria-hidden>
        <path d="M12 3 2 20.5h20L12 3Z" />
        <path d="M12 10v4.5M12 17.5v.01" />
      </svg>
      <p className="text-xs leading-relaxed">
        <strong className="block text-sm uppercase tracking-[0.06em]">{title}</strong>
        {children}
      </p>
    </div>
  );
}

/** Aviso para las boxys: hay muy pocas unidades y el staff confirma la disponibilidad por mensaje. */
export function StockWarning() {
  return <RedNotice title="Boxys: sujeto al stock del momento">Los chicos del staff te van a mandar un mensaje y te van a decir si está disponible.</RedNotice>;
}
