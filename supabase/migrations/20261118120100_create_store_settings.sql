-- ─────────────────────────────────────────────────────────────
-- NAREL — Configuración de la tienda (una sola fila)
-- Reemplaza las constantes de lib/catalog.ts: TRANSFER_DISCOUNT, NEW_DAYS,
-- FREE_SHIPPING_FROM, MAX_INSTALLMENTS, WHATSAPP_*, INSTAGRAM_*, FEATURED_SET_ID, VIDEO_DROP_ID,
-- y lo que se edita en Panel → Configuración y Panel → Secciones.
-- ─────────────────────────────────────────────────────────────

create table public.store_settings (
  id                 boolean primary key default true check (id), -- fuerza una única fila
  transfer_discount  numeric(4,3) not null default 0.20 check (transfer_discount >= 0 and transfer_discount < 1),
  new_days           integer not null default 21 check (new_days >= 0),
  free_shipping_from numeric(12,2) not null default 100000 check (free_shipping_from >= 0),
  max_installments   smallint not null default 3 check (max_installments between 1 and 24),
  whatsapp_number    text not null default '5493425903077' check (whatsapp_number ~ '^[0-9]{8,15}$'),
  whatsapp_display   text not null default '+54 9 3425 90-3077',
  instagram_url      text not null default 'https://www.instagram.com/narel_local/',
  instagram_handle   text not null default '@narel_local',
  low_stock_threshold integer not null default 3 check (low_stock_threshold between 0 and 100),
  announcements      text[] not null default '{}',
  shipping_methods   jsonb not null default '[]' check (jsonb_typeof(shipping_methods) = 'array'),
  home_sections      jsonb not null default '{"banner":true,"promos":true,"videoDrop":true,"featuredSet":true,"catalog":true,"lookbook":true,"instagram":true}'
                       check (jsonb_typeof(home_sections) = 'object'),
  featured_set_id    uuid references public.products (id) on delete set null,
  video_drop_id      uuid references public.products (id) on delete set null,
  -- privados: solo el panel (la tienda no tiene permiso sobre estas columnas)
  transfer_info      text not null default '',
  owner_name         text not null default 'Narel',
  updated_at         timestamptz not null default now()
);
comment on column public.store_settings.transfer_discount is '0.20 = 20% OFF pagando por transferencia o efectivo.';
comment on column public.store_settings.featured_set_id   is 'Conjunto destacado de la home (FeaturedSet).';
comment on column public.store_settings.video_drop_id     is 'Drop en video de la home (VideoDrop). No aparece en la grilla.';
comment on column public.store_settings.shipping_methods  is '[{ "id": "correo", "label": "Correo Argentino", "price": 8500, "pickup": false }, …]';
comment on column public.store_settings.home_sections     is 'Secciones de la home prendidas/apagadas: banner, promos, videoDrop, featuredSet, catalog, lookbook, instagram.';
comment on column public.store_settings.transfer_info     is 'Alias / CBU para pasar por WhatsApp. Privado (solo admin).';

insert into public.store_settings (id) values (true);

create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- Precio por transferencia: mismo cálculo que transferPrice() del front (redondeo a $100).
create or replace function public.transfer_price(p_price numeric, p_discount numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select round(p_price * (1 - p_discount) / 100) * 100;
$$;
