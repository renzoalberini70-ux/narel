import { promises as fs } from 'fs';
import path from 'path';
import { UPLOADS_DIR } from '@/lib/db';

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4' };

/** Sirve las fotos subidas desde el panel (/data/uploads). */
export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  const name = params.path.join('/');
  if (!/^[a-z0-9._-]+$/i.test(name) || name.includes('..')) return new Response('No encontrado', { status: 404 });
  const type = TYPES[path.extname(name).toLowerCase()];
  if (!type) return new Response('No encontrado', { status: 404 });
  try {
    const file = await fs.readFile(path.join(UPLOADS_DIR, name));
    return new Response(file, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch {
    return new Response('No encontrado', { status: 404 });
  }
}
