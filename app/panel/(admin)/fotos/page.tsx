import { requireSuperadmin } from '@/lib/admin/session';
import { readDb } from '@/lib/db';
import { PageHeader } from '@/components/panel/ui';
import { BulkPhotos } from '@/components/panel/products/BulkPhotos';

export default async function FotosPage() {
  await requireSuperadmin(); // solo superadmins: al dueño le da "no encontrado"
  const db = await readDb();
  const products = db.products.map((p) => ({ id: p.id, name: p.name, variant: p.variant, images: p.images }));
  return (
    <>
      <PageHeader
        title="Fotos masivas"
        subtitle={
          <>
            Arrastrá <strong className="text-fg">una carpeta</strong> que tenga <strong className="text-fg">una subcarpeta por prenda y color</strong>, con el mismo nombre que en el Excel:
            <code className="mt-2 block font-mono text-[13px] text-fg">Fotos / Buzo Frizado GU - Negro / foto1.jpg, foto2.jpg…</code>
            <span className="mt-1 block">El orden de las fotos es el orden alfabético (la primera es la principal). Las fotos se achican solas al subirlas.</span>
          </>
        }
      />
      <BulkPhotos products={products} />
    </>
  );
}
