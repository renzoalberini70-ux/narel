import { NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin/session';
import { readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Descarga una copia completa (productos, pedidos, arrepentimientos, configuración) en JSON.
 * Es una copia para tener a mano: Supabase además hace sus propios backups del proyecto.
 */
export async function GET() {
  // la copia está en Configuración: solo superadmins
  const admin = await getAdmin();
  if (!admin?.isSuper) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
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
