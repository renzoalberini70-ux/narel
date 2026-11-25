-- ─────────────────────────────────────────────────────────────
-- NAREL — Superadmins (los desarrolladores) ocultos para el dueño
--
-- Dos tipos de usuario del panel, los dos con role = 'admin':
--   · dueño       → is_super = false. Ve resumen, pedidos, productos, importar y las
--                   categorías del catálogo.
--   · superadmin  → is_super = true. Ve todo: combos, configuración, fotos masivas,
--                   fotos del estudio y arrepentimientos.
--
-- El dueño no puede saber que existen superadmins: no ve sus perfiles (ni su nombre en
-- el historial de pedidos) y no puede cambiar roles. Todo lo exclusivo del superadmin
-- también está cerrado en la base, no solo escondido en el panel.
--
-- Se marca un superadmin con: npm run db:admin -- --super <mail> <clave> "Nombre"
-- ─────────────────────────────────────────────────────────────

alter table public.profiles add column is_super boolean not null default false;
comment on column public.profiles.is_super is 'Superadmin (desarrolladores). Invisible para los demás admins.';

-- ¿El usuario actual es superadmin activo?
create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active and is_super
  );
$$;

revoke execute on function public.is_superadmin() from public;
grant  execute on function public.is_superadmin() to anon, authenticated;

create or replace function public.require_superadmin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_superadmin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.require_superadmin() from public, anon;
grant  execute on function public.require_superadmin() to authenticated;

-- ── perfiles: el dueño no ve superadmins ni toca roles ─────
drop policy "Perfiles: cada uno ve el suyo, admin ve todos" on public.profiles;
drop policy "Perfiles: solo admin edita" on public.profiles;

create policy "Perfiles: cada uno el suyo, admin los no-super, superadmin todos" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_superadmin())
    or ((select public.is_admin()) and not is_super)
  );

create policy "Perfiles: solo superadmin edita" on public.profiles
  for update to authenticated
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

grant update (is_super) on public.profiles to authenticated;

-- ── configuración: lectura igual que antes, edición solo superadmin ──
drop policy "Admin: editar configuración" on public.store_settings;
create policy "Superadmin: editar configuración" on public.store_settings
  for update to authenticated
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

-- ── combos (Sector 2x1): edición solo superadmin ───────────
drop policy "Admin: alta en promos" on public.promos;
drop policy "Admin: edición en promos" on public.promos;
drop policy "Admin: baja en promos" on public.promos;
create policy "Superadmin: alta en promos" on public.promos
  for insert to authenticated with check ((select public.is_superadmin()));
create policy "Superadmin: edición en promos" on public.promos
  for update to authenticated using ((select public.is_superadmin())) with check ((select public.is_superadmin()));
create policy "Superadmin: baja en promos" on public.promos
  for delete to authenticated using ((select public.is_superadmin()));

-- ── fotos del estudio: edición solo superadmin ─────────────
drop policy "Studio: admin agrega" on public.studio_photos;
drop policy "Studio: admin edita" on public.studio_photos;
drop policy "Studio: admin borra" on public.studio_photos;
create policy "Studio: superadmin agrega" on public.studio_photos
  for insert to authenticated with check ((select public.is_superadmin()));
create policy "Studio: superadmin edita" on public.studio_photos
  for update to authenticated using ((select public.is_superadmin())) with check ((select public.is_superadmin()));
create policy "Studio: superadmin borra" on public.studio_photos
  for delete to authenticated using ((select public.is_superadmin()));

-- ── arrepentimientos: solo superadmin (la web los sigue creando por create_return) ──
drop policy "Arrepentimientos: admin ve" on public.return_requests;
drop policy "Arrepentimientos: admin edita la nota" on public.return_requests;
drop policy "Arrepentimientos: admin ve el historial" on public.return_events;
create policy "Arrepentimientos: superadmin ve" on public.return_requests
  for select to authenticated using ((select public.is_superadmin()));
create policy "Arrepentimientos: superadmin edita la nota" on public.return_requests
  for update to authenticated using ((select public.is_superadmin())) with check ((select public.is_superadmin()));
create policy "Arrepentimientos: superadmin ve el historial" on public.return_events
  for select to authenticated using ((select public.is_superadmin()));

create or replace function public.admin_set_return_status(p_id uuid, p_status public.return_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.return_status;
  lbl   jsonb := jsonb '{"pendiente":"Pendiente","en_proceso":"En proceso","resuelto":"Resuelto","rechazado":"Rechazado"}';
begin
  perform public.require_superadmin();
  select status into v_old from public.return_requests where id = p_id for update;
  if not found then
    raise exception 'La solicitud no existe';
  end if;
  if v_old = p_status then
    return;
  end if;
  update public.return_requests set status = p_status where id = p_id;
  insert into public.return_events (return_id, text) values (p_id, (lbl ->> v_old::text) || ' → ' || (lbl ->> p_status::text));
end;
$$;
