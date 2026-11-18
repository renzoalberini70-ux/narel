// Fotos en el navegador: se achican a 1600px (JPG) antes de subir → rápido y liviano.

const MAX_SIDE = 1600;

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  }
}

export async function resizeImage(file: File, max = MAX_SIDE, quality = 0.85): Promise<Blob> {
  const src = await loadBitmap(file);
  const w0 = 'naturalWidth' in src ? src.naturalWidth : src.width;
  const h0 = 'naturalHeight' in src ? src.naturalHeight : src.height;
  const scale = Math.min(1, max / Math.max(w0, h0));
  const w = Math.round(w0 * scale);
  const h = Math.round(h0 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src as CanvasImageSource, 0, 0, w, h);
  if ('close' in src) src.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la foto'))), 'image/jpeg', quality));
}

export const isImageFile = (f: File) => /^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name);

/** Achica y sube las fotos (de a 6). Devuelve las URLs en el mismo orden. */
export async function uploadImages(files: File[], name: string, onProgress?: (done: number, total: number) => void): Promise<string[]> {
  const urls: string[] = [];
  const chunk = 6;
  for (let i = 0; i < files.length; i += chunk) {
    const form = new FormData();
    form.append('name', name);
    const part = files.slice(i, i + chunk);
    for (const f of part) {
      const blob = await resizeImage(f);
      form.append('files', new File([blob], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }));
    }
    const res = await fetch('/api/panel/upload', { method: 'POST', body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'No se pudieron subir las fotos');
    urls.push(...data.urls);
    onProgress?.(Math.min(files.length, i + chunk), files.length);
  }
  return urls;
}
