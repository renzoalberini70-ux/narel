-- ─────────────────────────────────────────────────────────────
-- NAREL — Perfiles y rol admin
-- Los clientes NO tienen cuenta. Solo existen usuarios del panel.
-- Todo usuario nuevo nace con rol 'user' (sin permisos); el rol 'admin' se asigna
-- a mano desde SQL (ver README de supabase/). El cliente nunca puede elegir su rol.
-- ─────────────────────────────────────────────────────────────

create type public.user_role as enum ('user', 'admin');

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  name       text,
  role       public.user_role not null default 'user',
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Perfil automático al crear el usuario en Supabase Auth (siempre rol 'user').
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, coalesce(new.email, ''), new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ¿El usuario actual es admin activo? Lo usan las políticas RLS y las RPC.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active
  );
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
-- anon también la necesita: las políticas RLS de lectura pública la evalúan (devuelve false).
revoke execute on function public.is_admin() from public;
grant  execute on function public.is_admin() to anon, authenticated;
