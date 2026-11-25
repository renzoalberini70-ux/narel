-- ─────────────────────────────────────────────────────────────
-- NAREL — Book de fotos del estudio (tatuajes y piercings) y de la barbería.
-- Las fotos se suben desde Panel → Fotos del estudio al bucket "products"
-- (ruta products/studio-<sección>/<archivo>). La tienda las lee sin sesión.
-- ─────────────────────────────────────────────────────────────

create table public.studio_photos (
  id         uuid primary key default gen_random_uuid(),
  section    text not null check (section in ('estudio', 'barberia')),
  url        text not null check (url <> ''),
  alt        text not null default '',
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
comment on table public.studio_photos is 'Fotos del book: estudio = tatuajes y piercings (Maldito Duende), barberia = Narel Barber.';

create index studio_photos_section_position on public.studio_photos (section, position);

alter table public.studio_photos enable row level security;

revoke all on public.studio_photos from anon, authenticated;
grant select on public.studio_photos to anon, authenticated;
grant insert, update, delete on public.studio_photos to authenticated;

create policy "Studio: lectura pública" on public.studio_photos
  for select to anon, authenticated
  using (true);

create policy "Studio: admin agrega" on public.studio_photos
  for insert to authenticated
  with check ((select public.is_admin()));

create policy "Studio: admin edita" on public.studio_photos
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Studio: admin borra" on public.studio_photos
  for delete to authenticated
  using ((select public.is_admin()));

-- fotos que ya estaban en la web (public/studio): quedan cargadas y se pueden borrar desde el panel
insert into public.studio_photos (section, url, alt, position) values
  ('estudio', '/studio/tattoo-san-miguel.jpg', 'Tatuaje de San Miguel Arcángel en el brazo', 0),
  ('estudio', '/studio/tattoo-cuello-angel.jpg', 'Tatuaje en el cuello: ángel rezando con lettering One Life One Chance', 1),
  ('estudio', '/studio/tattoo-dragon.jpg', 'Tatuaje de dragón en negro y rojo en el antebrazo', 2),
  ('estudio', '/studio/piercing-septum-labios.jpg', 'Piercings de septum y labios con spikes', 3),
  ('estudio', '/studio/piercing-helix.jpg', 'Hélix piercing con strass', 4),
  ('estudio', '/studio/piercing-labret.jpg', 'Labret para hélix o lóbulo, ópalo y strass', 5),
  ('estudio', '/studio/piercing-ombligo-serpiente.jpg', 'Piercing de ombligo con forma de serpiente y strass', 6),
  ('barberia', '/studio/barber-corte-1.jpg', 'Corte con degradé bajo y diseño de líneas', 0),
  ('barberia', '/studio/barber-corte-2.jpg', 'Corte con textura de rulos arriba y degradé', 1),
  ('barberia', '/studio/barber-corte-3.jpg', 'Corte mod con nuca marcada', 2),
  ('barberia', '/studio/barber-corte-4.jpg', 'Corte con degradé y raya diseñada', 3);
