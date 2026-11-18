import { promises as fs } from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { UPLOADS_DIR, randomCode } from '@/lib/db';
import { slugify } from '@/lib/store-types';

const MAX_BYTES = 8 * 1024 * 1024;
const EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

/** Sube fotos (ya achicadas en el navegador). Devuelve las URLs en el mismo orden. Protegido por middleware. */
export async function POST(req: Request) {
  const form = await req.formData();
  const base = slugify(String(form.get('name') ?? 'foto')) || 'foto';
  const files = form.getAll('files').filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: 'No llegaron fotos' }, { status: 400 });
  if (files.length > 30) return NextResponse.json({ error: 'Máximo 30 fotos por vez' }, { status: 400 });

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const urls: string[] = [];
  for (const f of files) {
    const ext = EXT[f.type];
    if (!ext) return NextResponse.json({ error: `Formato no admitido: ${f.name}` }, { status: 400 });
    if (f.size > MAX_BYTES) return NextResponse.json({ error: `La foto ${f.name} pesa demasiado` }, { status: 400 });
    const name = `${base}-${Date.now().toString(36)}-${randomCode(4).toLowerCase()}${ext}`;
    await fs.writeFile(path.join(UPLOADS_DIR, name), Buffer.from(await f.arrayBuffer()));
    urls.push(`/media/${name}`);
  }
  return NextResponse.json({ urls });
}
