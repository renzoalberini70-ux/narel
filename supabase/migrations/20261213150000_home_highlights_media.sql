-- Destacados: el drop en video puede tener sus propias fotos / videos (máximo 2, el primero es el principal).
-- home_content.drop.media = [{ "type": "video" | "image", "url": "..." }]. Vacío = los videos del producto.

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
