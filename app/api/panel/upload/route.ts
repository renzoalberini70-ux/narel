import { NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin/session';
import { randomCode } from '@/lib/db';
import { slugify } from '@/lib/store-types';

const MAX_BYTES = 8 * 1024 * 1024;
const EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const BUCKET = 'products';

/**
 * Sube fotos (ya achicadas en el navegador) al bucket "products" de Supabase Storage.
 * Devuelve las URLs públicas en el mismo orden. Solo admin (lo verifica acá y el bucket).
 */
export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const form = await req.formData();
  const base = slugify(String(form.get('name') ?? 'foto')) || 'foto';
  const files = form.getAll('files').filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: 'No llegaron fotos' }, { status: 400 });
  if (files.length > 30) return NextResponse.json({ error: 'Máximo 30 fotos por vez' }, { status: 400 });

  const urls: string[] = [];
  for (const f of files) {
    const ext = EXT[f.type];
    if (!ext) return NextResponse.json({ error: `Formato no admitido: ${f.name}` }, { status: 400 });
    if (f.size > MAX_BYTES) return NextResponse.json({ error: `La foto ${f.name} pesa demasiado` }, { status: 400 });
    const path = `${base}/${Date.now().toString(36)}-${randomCode(4).toLowerCase()}${ext}`;
    const { error } = await admin.supabase.storage.from(BUCKET).upload(path, f, {
      contentType: f.type,
      cacheControl: '31536000',
    });
    if (error) return NextResponse.json({ error: `No se pudo subir ${f.name}: ${error.message}` }, { status: 500 });
    urls.push(admin.supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
  }
  return NextResponse.json({ urls });
}
