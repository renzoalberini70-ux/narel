-- ─────────────────────────────────────────────────────────────
-- NAREL — Storage: bucket público "products" (fotos, portadas, videos, .glb)
-- Público para leer por URL (la tienda y las vistas previas de redes).
-- Solo el admin sube, reemplaza o borra.
-- Convención de rutas: products/<slug-del-producto>/<archivo>
-- ─────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'products', 'products', true,
  52428800, -- 50 MB (videos)
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'model/gltf-binary']
)
on conflict (id) do nothing;

create policy "Storage products: admin lista" on storage.objects
  for select to authenticated
  using (bucket_id = 'products' and (select public.is_admin()));

create policy "Storage products: admin sube" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'products' and (select public.is_admin()));

create policy "Storage products: admin reemplaza" on storage.objects
  for update to authenticated
  using (bucket_id = 'products' and (select public.is_admin()))
  with check (bucket_id = 'products' and (select public.is_admin()));

create policy "Storage products: admin borra" on storage.objects
  for delete to authenticated
  using (bucket_id = 'products' and (select public.is_admin()));
