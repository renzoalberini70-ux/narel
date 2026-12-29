-- ─────────────────────────────────────────────────────────────
-- Fotos de los combos (Sector 2x1), editables desde el panel → Secciones por el dueño y el superadmin.
-- image_url = portada; gallery = las demás fotos, que en la tienda van pasando.
-- El resto del combo (precio, título, cantidad) lo sigue editando solo un superadmin.
-- ─────────────────────────────────────────────────────────────

alter table public.promos add column if not exists gallery text[] not null default '{}';
comment on column public.promos.gallery is 'Fotos extra del combo, después de la portada (image_url).';

-- admin_save_promo_photos(slug, fotos, encuadre) — la primera foto es la portada.
create or replace function public.admin_save_promo_photos(p_slug text, p_photos text[], p_position text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if coalesce(cardinality(p_photos), 0) not between 1 and 6 then
    raise exception 'El combo lleva entre 1 y 6 fotos' using errcode = 'P0001';
  end if;
  -- fotos: archivos del sitio o subidas al Storage del proyecto
  if exists (select 1 from unnest(p_photos) u where coalesce(u, '') !~ '^(/|https?://)' or length(u) > 500) then
    raise exception 'Una foto del combo no es válida' using errcode = 'P0001';
  end if;
  if coalesce(p_position, '') !~ '^\d{1,3}% \d{1,3}%$' then
    raise exception 'El encuadre no es válido' using errcode = 'P0001';
  end if;

  update public.promos
  set image_url = p_photos[1], gallery = p_photos[2:], image_position = p_position
  where slug = p_slug;
  if not found then
    raise exception 'El combo no existe' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.admin_save_promo_photos(text, text[], text) from public, anon;
grant  execute on function public.admin_save_promo_photos(text, text[], text) to authenticated;
