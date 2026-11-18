-- ─────────────────────────────────────────────────────────────
-- NAREL — Protecciones del panel + pedidos en tiempo real
--   1. Nunca puede quedar la tienda sin un admin activo (ni por error propio).
--   2. El email de profiles sigue al de Supabase Auth si se cambia.
--   3. orders y return_requests en Realtime: el panel ve los pedidos nuevos al instante
--      (Realtime respeta RLS: solo los admins reciben los cambios).
-- ─────────────────────────────────────────────────────────────

-- ── 1. último admin ─────────────────────────────────────────
create or replace function public.keep_one_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- solo importa si la fila era un admin activo y deja de serlo (o se borra)
  if old.role = 'admin' and old.active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.active)
     and not exists (
       select 1 from public.profiles
       where id <> old.id and role = 'admin' and active
     )
  then
    raise exception 'Tiene que quedar al menos un admin activo';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger profiles_keep_one_admin
  before update of role, active or delete on public.profiles
  for each row execute function public.keep_one_admin();

revoke execute on function public.keep_one_admin() from public, anon, authenticated;

-- ── 2. email sincronizado con Auth ──────────────────────────
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

-- ── 3. realtime ─────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.orders, public.return_requests;
  end if;
end;
$$;
