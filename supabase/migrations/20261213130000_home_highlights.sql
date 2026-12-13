-- ─────────────────────────────────────────────────────────────
-- Destacados de la home (Drop en video + Conjunto de la semana) editables por el dueño,
-- y el interruptor general del Sector 2x1.
-- store_settings solo lo edita un superadmin (RLS), así que el dueño pasa por estas funciones.
-- ─────────────────────────────────────────────────────────────

alter table public.store_settings
  add column home_content jsonb not null default '{}' check (jsonb_typeof(home_content) = 'object');
comment on column public.store_settings.home_content is
  'Textos y foto de los destacados de la home. { drop: {kicker, eyebrow, title, description}, set: {kicker, title, description, image, cta} }. Vacío = lo del producto.';

-- la tienda lo lee
grant select (home_content) on public.store_settings to anon;

-- Texto corto y limpio (o null si viene vacío).
create or replace function public.clean_text(p text, p_max integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(btrim(coalesce(p, '')), p_max), '');
$$;

-- admin_save_home_highlights(p) — p: {
--   videoDrop: bool, videoDropId: uuid|null, featuredSet: bool, featuredSetId: uuid|null,
--   drop: {kicker, eyebrow, title, description}, set: {kicker, title, description, image, cta} }
create or replace function public.admin_save_home_highlights(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_drop uuid := nullif(p ->> 'videoDropId', '')::uuid;
  v_set  uuid := nullif(p ->> 'featuredSetId', '')::uuid;
  v_img  text := public.clean_text(p -> 'set' ->> 'image', 500);
begin
  perform public.require_admin();
  if v_drop is not null and not exists (select 1 from public.products where id = v_drop) then
    raise exception 'El producto del drop no existe' using errcode = 'P0001';
  end if;
  if v_set is not null and not exists (select 1 from public.products where id = v_set) then
    raise exception 'El conjunto elegido no existe' using errcode = 'P0001';
  end if;
  -- fotos: archivos del sitio o subidas al Storage del proyecto
  if v_img is not null and v_img !~ '^(/|https?://)' then
    raise exception 'La foto del conjunto no es válida' using errcode = 'P0001';
  end if;

  update public.store_settings
  set video_drop_id   = v_drop,
      featured_set_id = v_set,
      home_sections   = home_sections || jsonb_build_object(
                          'videoDrop',   coalesce((p ->> 'videoDrop')::boolean, true),
                          'featuredSet', coalesce((p ->> 'featuredSet')::boolean, true)),
      home_content    = jsonb_strip_nulls(jsonb_build_object(
        'drop', jsonb_strip_nulls(jsonb_build_object(
          'kicker',      public.clean_text(p -> 'drop' ->> 'kicker', 60),
          'eyebrow',     public.clean_text(p -> 'drop' ->> 'eyebrow', 60),
          'title',       public.clean_text(p -> 'drop' ->> 'title', 60),
          'description', public.clean_text(p -> 'drop' ->> 'description', 600))),
        'set', jsonb_strip_nulls(jsonb_build_object(
          'kicker',      public.clean_text(p -> 'set' ->> 'kicker', 60),
          'title',       public.clean_text(p -> 'set' ->> 'title', 60),
          'description', public.clean_text(p -> 'set' ->> 'description', 600),
          'image',       v_img,
          'cta',         public.clean_text(p -> 'set' ->> 'cta', 40)))))
  where id;
end;
$$;

-- admin_set_promos_enabled(p_on) — muestra u oculta todo el Sector 2x1 en la tienda.
create or replace function public.admin_set_promos_enabled(p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.store_settings
  set home_sections = home_sections || jsonb_build_object('promos', coalesce(p_on, true))
  where id;
end;
$$;

revoke execute on function public.admin_save_home_highlights(jsonb) from public, anon;
revoke execute on function public.admin_set_promos_enabled(boolean) from public, anon;
grant  execute on function public.admin_save_home_highlights(jsonb) to authenticated;
grant  execute on function public.admin_set_promos_enabled(boolean) to authenticated;
