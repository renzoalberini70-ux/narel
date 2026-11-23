/** Scroll suave a un id, compensando la navbar fija. Dispara un "flash" en el destino. */
export function scrollToSection(id: string, offset = 104) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  scrollToY(top);
  history.replaceState(null, '', `#${id}`);
  el.dispatchEvent(new CustomEvent('narel:arrive'));
}

/** Scroll suave a una posición: usa Lenis si está activo (computadora), si no el scroll nativo. */
export function scrollToY(top: number) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (window.__lenis && !reduce) {
    window.__lenis.scrollTo(top, { duration: 1.2, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
    return;
  }
  window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}

/** Frena / reanuda el scroll suave (cuando se abre el carrito o un modal). */
export function lockScroll(locked: boolean) {
  if (locked) window.__lenis?.stop();
  else window.__lenis?.start();
}
