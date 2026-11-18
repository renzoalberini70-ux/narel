import { readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Descarga una copia completa de la base (productos, pedidos, configuración). Protegido por middleware. */
export async function GET() {
  const db = await readDb();
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(db, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="narel-backup-${date}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
