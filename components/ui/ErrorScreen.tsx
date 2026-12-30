'use client';

import { useEffect, useState } from 'react';

const KEY = 'narel-recarga';

/** Si una pantalla falla, se recarga sola una vez. Si vuelve a fallar enseguida, muestra un botón (nunca la pantalla blanca de Next). */
export function ErrorScreen({ error }: { error: Error }) {
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    console.error('[pantalla]', error);
    try {
      const last = Number(sessionStorage.getItem(KEY) ?? 0);
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem(KEY, String(Date.now()));
        window.location.reload();
        return;
      }
    } catch {}
    setStuck(true);
  }, [error]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24, background: '#000', color: '#ececee', textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
      <p>{stuck ? 'No pudimos cargar esta página.' : 'Cargando…'}</p>
      {stuck && (
        <button type="button" onClick={() => window.location.reload()} style={{ background: '#ececee', color: '#000', border: 0, borderRadius: 999, padding: '14px 28px', fontWeight: 700 }}>
          Volver a cargar
        </button>
      )}
    </div>
  );
}
