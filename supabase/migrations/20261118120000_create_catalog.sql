-- ─────────────────────────────────────────────────────────────
-- NAREL — Catálogo
-- categorías, combos 2x1, productos, fotos/videos, talles con stock y conjuntos.
-- Reemplaza los datos hardcodeados de lib/catalog.ts (PRODUCTS, PROMOS).
-- ─────────────────────────────────────────────────────────────

create type public.media_kind as enum ('image', 'video');

-- updated_at automático
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ── categorías ──────────────────────────────────────────────
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name       text not null check (length(btrim(name)) > 0),
  position      integer not null default 0,
  active        boolean not null default true,
  default_sizes text[] not null default '{}',
  created_at    timestamptz not null default now()
);
comment on table public.categories is 'Filtros del catálogo (baggies, bermudas, boxys, buzos, camperas, conjuntos, zapatillas).';
comment on column public.categories.active is 'false = la categoría y sus productos no se muestran en la tienda.';
comment on column public.categories.default_sizes is 'Talles que el panel propone al crear un producto de esta categoría.';

-- ── combos 2x1 (solo efectivo / transferencia) ──────────────
create table public.promos (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  qty            integer not null check (qty >= 2),
  title          text not null check (length(btrim(title)) > 0),
  kicker         text,
  total          numeric(12,2) not null check (total > 0),
  image_url      text,
  image_position text,
  position       integer not null default 0,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table public.promos is 'Combos del Sector 2x1: llevás qty prendas por total (solo efectivo/transferencia).';

create trigger promos_updated_at before update on public.promos
  for each row execute function public.set_updated_at();

-- ── productos ───────────────────────────────────────────────
create table public.products (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         text not null check (length(btrim(name)) > 0),
  variant      text not null default '',
  description  text not null default '',
  details      text[] not null default '{}',
  category_id  uuid not null references public.categories (id) on delete restrict,
  price        numeric(12,2) not null check (price >= 0),
  compare_at   numeric(12,2) check (compare_at is null or compare_at > price),
  installments smallint check (installments is null or installments between 1 and 24),
  cost         numeric(12,2) check (cost is null or cost >= 0),
  sku          text,
  promo_id     uuid references public.promos (id) on delete set null,
  model3d_url  text,
  sold_out     boolean not null default false,
  active       boolean not null default true,
  added_at     timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on column public.products.price       is 'Precio de lista (tarjeta / Mercado Pago), ARS.';
comment on column public.products.compare_at  is 'Precio "antes" tachado (conjuntos / rebajas).';
comment on column public.products.cost        is 'Costo por unidad (solo panel, para ver el margen). La tienda no lo puede leer.';
comment on column public.products.details     is 'Detalles en lista (uno por renglón en el panel).';
comment on column public.products.sold_out    is 'Agotado manual de toda la prenda. Por talle se usa product_variants.stock = 0.';
comment on column public.products.active      is 'false = oculto de la tienda (borrador / dado de baja). Sin fotos tampoco se muestra.';
comment on column public.products.added_at    is 'Fecha de alta: define la etiqueta NUEVO (store_settings.new_days).';

create index products_category_id_idx on public.products (category_id);
create index products_promo_id_idx    on public.products (promo_id);
create index products_active_idx      on public.products (active, added_at desc);

create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- ── fotos y videos ──────────────────────────────────────────
-- image position 0 = principal, 1 = hover, resto galería.
-- En productos con video, las images son las portadas de cada video (mismo position).
create table public.product_media (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  kind       public.media_kind not null,
  url        text not null check (length(btrim(url)) > 0),
  alt        text,
  position   integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  -- deferrable: permite reordenar dentro de una transacción sin chocar
  constraint product_media_position_key unique (product_id, kind, position) deferrable initially deferred
);

-- ── talles y stock ──────────────────────────────────────────
-- Prendas sueltas: un solo grupo ("Talle").
-- Los conjuntos NO tienen talles propios: usan los de sus prendas (product_set_items).
create table public.product_variants (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products (id) on delete cascade,
  group_label    text not null default 'Talle' check (length(btrim(group_label)) > 0),
  group_position integer not null default 0,
  size           text not null check (length(btrim(size)) > 0),
  position       integer not null default 0,
  stock          integer not null default 0 check (stock >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint product_variants_size_key unique (product_id, group_label, size)
);
comment on column public.product_variants.stock is 'Unidades disponibles. 0 = talle agotado. Se descuenta al confirmar un pedido.';

create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

-- ── conjuntos ───────────────────────────────────────────────
-- Un conjunto (ej. Cross × Jaque Mate) se arma con prendas existentes.
-- group_label es el nombre del selector de talle en la ficha ("Campera", "Baggy").
create table public.product_set_items (
  set_id      uuid not null references public.products (id) on delete cascade,
  item_id     uuid not null references public.products (id) on delete restrict,
  group_label text not null check (length(btrim(group_label)) > 0),
  position    integer not null default 0,
  primary key (set_id, item_id),
  constraint product_set_items_label_key unique (set_id, group_label),
  constraint product_set_items_not_self check (set_id <> item_id)
);
create index product_set_items_item_id_idx on public.product_set_items (item_id);

-- Sin conjuntos anidados y sin talles propios en un conjunto.
create or replace function public.check_set_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.product_set_items where set_id = new.item_id) then
    raise exception 'Un conjunto no puede contener otro conjunto';
  end if;
  if exists (select 1 from public.product_set_items where item_id = new.set_id) then
    raise exception 'Una prenda que forma parte de un conjunto no puede ser conjunto';
  end if;
  if exists (select 1 from public.product_variants where product_id = new.set_id) then
    raise exception 'Un conjunto no tiene talles propios: borrá sus talles antes de agregarle prendas';
  end if;
  return new;
end;
$$;

create trigger product_set_items_check before insert or update on public.product_set_items
  for each row execute function public.check_set_item();

create or replace function public.check_variant_not_set()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.product_set_items where set_id = new.product_id) then
    raise exception 'Un conjunto no tiene talles propios: se usan los de sus prendas';
  end if;
  return new;
end;
$$;

create trigger product_variants_not_set before insert or update on public.product_variants
  for each row execute function public.check_variant_not_set();
