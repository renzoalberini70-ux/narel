'use client';

import { ErrorScreen } from '@/components/ui/ErrorScreen';

/** Errores del layout raíz: reemplaza la página entera, por eso lleva su propio <html>. */
export default function GlobalError({ error }: { error: Error }) {
  return (
    <html lang="es-AR" translate="no" className="notranslate">
      <body style={{ margin: 0 }}>
        <ErrorScreen error={error} />
      </body>
    </html>
  );
}
