/** Scroll suave a un id, compensando la navbar fija. Dispara un "flash" en el destino. */
export function scrollToSection(id: string, offset = 104) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  history.replaceState(null, '', `#${id}`);
  el.dispatchEvent(new CustomEvent('narel:arrive'));
}
