-- ─────────────────────────────────────────────────────────────
-- NAREL — Lookbook editable desde el panel (solo superadmin).
-- Las fotos del lookbook van en la misma tabla que el book del estudio,
-- con section = 'lookbook' (alt = el nombre que sale sobre la foto).
-- Se prende / apaga con home_sections.lookbook.
-- ─────────────────────────────────────────────────────────────

alter table public.studio_photos drop constraint studio_photos_section_check;
alter table public.studio_photos
  add constraint studio_photos_section_check check (section in ('estudio', 'barberia', 'lookbook'));

comment on table public.studio_photos is
  'Fotos del book: estudio = tatuajes y piercings (Maldito Duende), barberia = Narel Barber, lookbook = lookbook de la home.';

-- las fotos que ya tenía el lookbook en la web: quedan cargadas y se pueden borrar desde el panel
insert into public.studio_photos (section, url, alt, position)
select 'lookbook', v.url, v.alt, v.position
from (values
  ('/images/lookbook-thorn-duo.jpg', 'Thorn set', 0),
  ('/images/zip-plk-cross-3.jpg', 'Zip Cross', 1),
  ('/images/baggy-jaque-mate-duo.jpg', 'Jaque Mate', 2),
  ('/images/hoodie-thorn-blanco-2.jpg', 'Thorn blanco', 3),
  ('/images/zip-sx-crew.jpg', 'SX crew', 4),
  ('/images/baggy-savaige-back.jpg', 'Savaige', 5)
) as v(url, alt, position)
where not exists (select 1 from public.studio_photos where section = 'lookbook');

-- admin_set_lookbook_enabled(p_on) — muestra u oculta el lookbook de la home (solo superadmin).
create or replace function public.admin_set_lookbook_enabled(p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_superadmin();
  update public.store_settings
  set home_sections = home_sections || jsonb_build_object('lookbook', coalesce(p_on, true))
  where id;
end;
$$;

revoke execute on function public.admin_set_lookbook_enabled(boolean) from public, anon;
grant  execute on function public.admin_set_lookbook_enabled(boolean) to authenticated;
