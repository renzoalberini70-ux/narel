// ─────────────────────────────────────────────────────────────
// Datos del vendedor: la Ley 24.240 exige mostrarlos en toda tienda online.
// Los usan el pie de la web y las páginas legales.
// Fuente: checklist completado por el local (nov 2026).
// ─────────────────────────────────────────────────────────────

export const BUSINESS = {
  /** Razón social / titular. */
  legalName: 'Figueroa Matías Guillermo',
  cuit: '20-26739311-8',
  ivaCondition: 'Monotributo',
  fiscalAddress: 'San Martín 2029, Santa Fe, Santa Fe',
  email: 'localnarel@gmail.com',
  /** Link y QR de Data Fiscal (ARCA). Null hasta generarlo en la llamada. */
  dataFiscal: null as { href: string; qr: string } | null,
};
