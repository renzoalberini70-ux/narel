-- ─────────────────────────────────────────────────────────────
-- Reloj "Drop en proceso" de la home, editable desde el panel → Destacados.
-- home_content.clock = { enabled, title, doneTitle, note, endsAt, photos: [url] }. Sin clock = no se muestra.
-- ─────────────────────────────────────────────────────────────

create or replace function public.admin_save_drop_clock(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text := public.clean_text(p ->> 'title', 22);
  v_done  text := public.clean_text(p ->> 'doneTitle', 22);
  v_end   timestamptz;
  v_photos jsonb := coalesce(p -> 'photos', '[]'::jsonb);
begin
  perform public.require_admin();
  begin
    v_end   := (p ->> 'endsAt')::timestamptz;
  exception when others then
    raise exception 'La fecha del reloj no es válida' using errcode = 'P0001';
  end;
  if v_title is null or v_done is null then
    raise exception 'Completá los dos títulos del reloj' using errcode = 'P0001';
  end if;
  if v_end is null then
    raise exception 'Completá la fecha de apertura' using errcode = 'P0001';
  end if;
  if jsonb_typeof(v_photos) <> 'array' or jsonb_array_length(v_photos) > 8 then
    raise exception 'El drop lleva como máximo 8 fotos' using errcode = 'P0001';
  end if;
  -- fotos: archivos del sitio o subidas al Storage del proyecto
  if exists (select 1 from jsonb_array_elements_text(v_photos) u
              where coalesce(u, '') !~ '^(/|https?://)' or length(u) > 500) then
    raise exception 'Una foto del drop no es válida' using errcode = 'P0001';
  end if;

  update public.store_settings
  set home_content = home_content || jsonb_build_object('clock', jsonb_build_object(
        'enabled',   coalesce((p ->> 'enabled')::boolean, false),
        'title',     v_title,
        'doneTitle', v_done,
        'note',      coalesce(public.clean_text(p ->> 'note', 140), ''),
        'endsAt',    p ->> 'endsAt',
        'photos',    v_photos))
  where id;
end;
$$;

revoke execute on function public.admin_save_drop_clock(jsonb) from public, anon;
grant  execute on function public.admin_save_drop_clock(jsonb) to authenticated;

-- Guardar los destacados reescribe home_content entero: ahora conserva el reloj.
create or replace function public.admin_save_home_highlights(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_drop  uuid := nullif(p ->> 'videoDropId', '')::uuid;
  v_set   uuid := nullif(p ->> 'featuredSetId', '')::uuid;
  v_img   text := public.clean_text(p -> 'set' ->> 'image', 500);
  v_media jsonb := coalesce(p -> 'drop' -> 'media', '[]'::jsonb);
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
  if jsonb_typeof(v_media) <> 'array' or jsonb_array_length(v_media) > 2 then
    raise exception 'El drop lleva como máximo 2 fotos o videos' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(v_media) m
              where coalesce(m ->> 'type', '') not in ('image', 'video')
                 or coalesce(m ->> 'url', '') !~ '^(/|https?://)' or length(m ->> 'url') > 500) then
    raise exception 'Una foto o video del drop no es válido' using errcode = 'P0001';
  end if;

  update public.store_settings
  set video_drop_id   = v_drop,
      featured_set_id = v_set,
      home_sections   = home_sections || jsonb_build_object(
                          'videoDrop',   coalesce((p ->> 'videoDrop')::boolean, true),
                          'featuredSet', coalesce((p ->> 'featuredSet')::boolean, true)),
      home_content    = jsonb_strip_nulls(jsonb_build_object(
        'clock', home_content -> 'clock', -- lo guarda admin_save_drop_clock
        'drop', jsonb_strip_nulls(jsonb_build_object(
          'kicker',      public.clean_text(p -> 'drop' ->> 'kicker', 60),
          'eyebrow',     public.clean_text(p -> 'drop' ->> 'eyebrow', 60),
          'title',       public.clean_text(p -> 'drop' ->> 'title', 60),
          'description', public.clean_text(p -> 'drop' ->> 'description', 600),
          'media',       (select jsonb_agg(jsonb_build_object('type', m ->> 'type', 'url', m ->> 'url') order by i)
                            from jsonb_array_elements(v_media) with ordinality t(m, i)))),
        'set', jsonb_strip_nulls(jsonb_build_object(
          'kicker',      public.clean_text(p -> 'set' ->> 'kicker', 60),
          'title',       public.clean_text(p -> 'set' ->> 'title', 60),
          'description', public.clean_text(p -> 'set' ->> 'description', 600),
          'image',       v_img,
          'cta',         public.clean_text(p -> 'set' ->> 'cta', 40)))))
  where id;
end;
$$;
