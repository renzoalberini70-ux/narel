-- ─────────────────────────────────────────────────────────────
-- NAREL — Row Level Security
-- Visitantes (anon): solo leen el catálogo activo y la configuración.
-- Admin: administra todo. Pedidos: solo se crean por create_order() y
-- solo cambian de estado por update_order_status().
-- Ocultar botones en el panel NO es seguridad: la seguridad está acá.
-- ─────────────────────────────────────────────────────────────

alter table public.categories        enable row level security;
alter table public.promos            enable row level security;
alter table public.products          enable row level security;
alter table public.product_media     enable row level security;
alter table public.product_variants  enable row level security;
alter table public.product_set_items enable row level security;
alter table public.store_settings    enable row level security;
alter table public.profiles          enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.order_item_units  enable row level security;

-- ── permisos de tabla (RLS filtra encima de esto) ──────────
revoke all on public.categories, public.promos, public.products, public.product_media,
              public.product_variants, public.product_set_items, public.store_settings,
              public.profiles, public.orders, public.order_items, public.order_item_units
  from anon, authenticated;

grant select on public.categories, public.promos, public.products, public.product_media,
                public.product_variants, public.product_set_items, public.store_settings
  to anon, authenticated;

grant insert, update, delete on public.categories, public.promos, public.products,
                                public.product_media, public.product_variants, public.product_set_items
  to authenticated;

grant update (transfer_discount, new_days, free_shipping_from, max_installments,
              whatsapp_number, whatsapp_display, instagram_url, instagram_handle,
              featured_set_id, video_drop_id)
  on public.store_settings to authenticated;

grant select on public.profiles to authenticated;
grant update (name, role, active) on public.profiles to authenticated;

-- pedidos: el estado y los montos NO se pueden editar directo (solo por RPC)
grant select on public.orders, public.order_items, public.order_item_units to authenticated;
grant update (customer_name, customer_phone, customer_email, customer_notes,
              shipping_address, shipping_cost, admin_notes)
  on public.orders to authenticated;

-- ── catálogo: lectura pública de lo activo ──────────────────
create policy "Catálogo: ver categorías activas" on public.categories
  for select to anon, authenticated
  using (active or (select public.is_admin()));

create policy "Catálogo: ver promos activas" on public.promos
  for select to anon, authenticated
  using (active or (select public.is_admin()));

create policy "Catálogo: ver productos activos" on public.products
  for select to anon, authenticated
  using (active or (select public.is_admin()));

create policy "Catálogo: ver medios de productos activos" on public.product_media
  for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.products p where p.id = product_id and p.active)
  );

create policy "Catálogo: ver talles de productos activos" on public.product_variants
  for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.products p where p.id = product_id and p.active)
  );

create policy "Catálogo: ver prendas de conjuntos activos" on public.product_set_items
  for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.products p where p.id = set_id and p.active)
  );

create policy "Configuración: lectura pública" on public.store_settings
  for select to anon, authenticated
  using (true);

-- ── catálogo: escritura solo admin ──────────────────────────
do $$
declare
  t text;
begin
  foreach t in array array['categories', 'promos', 'products', 'product_media', 'product_variants', 'product_set_items'] loop
    execute format(
      'create policy "Admin: alta en %1$s" on public.%1$I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format(
      'create policy "Admin: edición en %1$s" on public.%1$I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format(
      'create policy "Admin: baja en %1$s" on public.%1$I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end;
$$;

create policy "Admin: editar configuración" on public.store_settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ── perfiles ────────────────────────────────────────────────
create policy "Perfiles: cada uno ve el suyo, admin ve todos" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Perfiles: solo admin edita" on public.profiles
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ── pedidos: solo admin ─────────────────────────────────────
create policy "Pedidos: admin ve" on public.orders
  for select to authenticated
  using ((select public.is_admin()));

create policy "Pedidos: admin edita datos de contacto/envío" on public.orders
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Pedidos: admin ve líneas" on public.order_items
  for select to authenticated
  using ((select public.is_admin()));

create policy "Pedidos: admin ve talles de líneas" on public.order_item_units
  for select to authenticated
  using ((select public.is_admin()));
