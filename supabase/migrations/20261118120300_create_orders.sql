-- ─────────────────────────────────────────────────────────────
-- NAREL — Pedidos y arrepentimientos (modelo del panel)
--
-- Pedido web: el checkout del carrito llama a create_web_order() con un código propio y los
-- datos del cliente → queda "esperando_pago" y la web abre WhatsApp con el resumen.
-- El local lo sigue desde el panel (admin_save_order / admin_set_order_status).
-- Pedido manual (WhatsApp / Instagram / local): admin_save_order() sin id.
--
-- Stock: se descuenta al pasar a pagado / despachado / entregado y vuelve si el
-- pedido vuelve a esperando_pago o se cancela (admin_set_order_status).
-- Un conjunto descuenta una unidad de cada prenda que lo forma.
--
-- Totales (igual que orderTotals() del panel):
--   subtotal  = Σ precio × cantidad
--   descuento = redondeo a $100 de subtotal × discount_pct
--   total     = subtotal − descuento − extra_discount + shipping_cost   (mínimo 0)
-- ─────────────────────────────────────────────────────────────

create type public.order_status   as enum ('esperando_pago', 'pagado', 'despachado', 'entregado', 'cancelado');
create type public.payment_method as enum ('a_definir', 'transferencia', 'efectivo', 'mercadopago', 'tarjeta');
create type public.order_origin   as enum ('web', 'whatsapp', 'instagram', 'local');
create type public.return_status  as enum ('pendiente', 'en_proceso', 'resuelto', 'rechazado');

-- código corto legible (sin 0/O/1/I): A3K9PQ7M
create or replace function public.random_code(p_len integer default 8)
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 32), 1), '' order by i)
  from extensions.gen_random_bytes(p_len) as b, generate_series(0, p_len - 1) as i;
$$;

-- ── pedidos ─────────────────────────────────────────────────
create table public.orders (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique check (code ~ '^[A-Z2-9]{6,12}$'),
  origin                public.order_origin   not null default 'whatsapp',
  status                public.order_status   not null default 'esperando_pago',
  payment_method        public.payment_method not null default 'a_definir',

  customer_name         text not null default '' check (length(customer_name) <= 120),
  customer_phone        text not null default '' check (length(customer_phone) <= 40),
  customer_email        text not null default '' check (length(customer_email) <= 160),
  customer_dni          text not null default '' check (length(customer_dni) <= 20),

  shipping_method_id    text not null default '',
  shipping_method_label text not null default '',
  shipping_pickup       boolean not null default false,
  shipping_address      text not null default '' check (length(shipping_address) <= 200),
  shipping_city         text not null default '' check (length(shipping_city) <= 80),
  shipping_province     text not null default '' check (length(shipping_province) <= 80),
  shipping_zip          text not null default '' check (length(shipping_zip) <= 12),
  shipping_cost         numeric(12,2) not null default 0 check (shipping_cost >= 0),
  tracking              text not null default '' check (length(tracking) <= 80),

  discount_pct          numeric(4,3)  not null default 0 check (discount_pct between 0 and 0.9),
  extra_discount        numeric(12,2) not null default 0 check (extra_discount >= 0),
  subtotal              numeric(12,2) not null default 0 check (subtotal >= 0),
  total                 numeric(12,2) not null default 0 check (total >= 0),

  note                  text not null default '' check (length(note) <= 1000),
  internal_note         text not null default '' check (length(internal_note) <= 2000),
  stock_applied         boolean not null default false,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
comment on column public.orders.note          is 'Lo que escribió el cliente.';
comment on column public.orders.internal_note is 'Nota privada del local.';
comment on column public.orders.discount_pct  is '0.2 = 20% (transferencia / efectivo).';
comment on column public.orders.stock_applied is 'true = el stock ya se descontó.';

create index orders_created_idx        on public.orders (created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);

create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name       text not null,
  variant    text not null default '',
  image      text,
  size_label text not null,
  qty        integer not null check (qty between 1 and 99),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  position   integer not null default 0
);
comment on column public.order_items.size_label is '"M" o "Campera L / Baggy 42" (mismo texto que sizeLabel() del front).';
create index order_items_order_id_idx   on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

-- Talle concreto que mueve cada renglón. Prenda suelta: 1 fila. Conjunto: 1 por prenda.
create table public.order_item_units (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  variant_id    uuid references public.product_variants (id) on delete set null,
  product_id    uuid references public.products (id) on delete set null,
  group_label   text not null,
  size          text not null
);
create index order_item_units_item_idx    on public.order_item_units (order_item_id);
create index order_item_units_variant_idx on public.order_item_units (variant_id);
create index order_item_units_product_idx on public.order_item_units (product_id);

-- Historial: qué pasó y quién lo hizo.
create table public.order_events (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references public.orders (id) on delete cascade,
  text       text not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default clock_timestamp()
);
create index order_events_order_idx on public.order_events (order_id, created_at desc);

-- ── arrepentimientos (Res. 424/2020) ────────────────────────
create table public.return_requests (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  name          text not null check (length(btrim(name)) between 1 and 120),
  email         text not null check (email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and length(email) <= 160),
  phone         text not null check (length(btrim(phone)) between 1 and 40),
  dni           text not null check (length(btrim(dni)) between 1 and 20),
  order_code    text not null default '' check (length(order_code) <= 20),
  purchase_date date,
  reason        text not null default '' check (length(reason) <= 1500),
  status        public.return_status not null default 'pendiente',
  internal_note text not null default '' check (length(internal_note) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint return_requests_order_or_date check (order_code <> '' or purchase_date is not null)
);
create index return_requests_created_idx on public.return_requests (created_at desc);

create trigger return_requests_updated_at before update on public.return_requests
  for each row execute function public.set_updated_at();

create table public.return_events (
  id         bigint generated always as identity primary key,
  return_id  uuid not null references public.return_requests (id) on delete cascade,
  text       text not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default clock_timestamp()
);
create index return_events_return_idx on public.return_events (return_id, created_at desc);

-- ═════════════════════════════════════════════════════════════
-- Funciones internas (no se pueden llamar desde la API)
-- ═════════════════════════════════════════════════════════════

create or replace function public.order_log(p_order_id uuid, p_text text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.order_events (order_id, text) values (p_order_id, p_text);
$$;

-- Talles concretos de un renglón a partir del texto del talle.
--   prenda de un grupo:  "M"
--   conjunto / varios:   "Campera L / Baggy 42"
create or replace function public.resolve_order_units(p_product_id uuid, p_size text)
returns table (variant_id uuid, product_id uuid, group_label text, size text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name   text;
  v_groups text[];
  v_items  uuid[];
  v_parts  text[];
  v_part   text;
  v_size   text;
  v_vid    uuid;
begin
  select name into v_name from public.products where id = p_product_id;
  if not found then
    raise exception 'Hay un producto que no existe';
  end if;
  p_size := btrim(coalesce(p_size, ''));

  if exists (select 1 from public.product_set_items s where s.set_id = p_product_id) then
    select array_agg(s.group_label order by s.position, s.group_label),
           array_agg(s.item_id     order by s.position, s.group_label)
      into v_groups, v_items
      from public.product_set_items s where s.set_id = p_product_id;
  else
    select array_agg(g.group_label order by g.pos, g.group_label), null::uuid[]
      into v_groups, v_items
      from (select v.group_label, min(v.group_position) as pos
              from public.product_variants v where v.product_id = p_product_id
             group by v.group_label) g;
  end if;

  if v_groups is null then
    raise exception 'Talle inválido en %', v_name;
  end if;

  v_parts := string_to_array(p_size, ' / ');
  if cardinality(v_groups) > 1 and cardinality(v_parts) <> cardinality(v_groups) then
    raise exception 'Talle inválido en %', v_name;
  end if;

  for i in 1 .. cardinality(v_groups) loop
    if cardinality(v_groups) = 1 then
      v_size := p_size;
    else
      v_size := null;
      foreach v_part in array v_parts loop
        if starts_with(v_part, v_groups[i] || ' ') then
          v_size := substr(v_part, length(v_groups[i]) + 2);
        end if;
      end loop;
    end if;
    if v_size is null or v_size = '' then
      raise exception 'Talle inválido en %', v_name;
    end if;

    if v_items is null then
      select v.id into v_vid from public.product_variants v
       where v.product_id = p_product_id and v.group_label = v_groups[i] and v.size = v_size;
    else
      select v.id into v_vid from public.product_variants v
       where v.product_id = v_items[i] and v.size = v_size
       order by v.group_position limit 1;
    end if;
    if v_vid is null then
      raise exception 'Talle inválido en % (% %)', v_name, v_groups[i], v_size;
    end if;

    variant_id  := v_vid;
    product_id  := coalesce(v_items[i], p_product_id);
    group_label := v_groups[i];
    size        := v_size;
    return next;
  end loop;
end;
$$;

-- Reemplaza los renglones de un pedido. p_items: [{ productId, size, qty, unitPrice? }]
create or replace function public.order_set_items(p_order_id uuid, p_items jsonb, p_allow_price boolean, p_only_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_it    jsonb;
  v_prod  public.products;
  v_qty   integer;
  v_price numeric;
  v_row   uuid;
  v_pos   integer := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene prendas';
  end if;
  if jsonb_array_length(p_items) > 40 then
    raise exception 'Demasiados renglones';
  end if;

  delete from public.order_items where order_id = p_order_id;

  for v_it in select value from jsonb_array_elements(p_items) loop
    begin
      select * into v_prod from public.products where id = (v_it ->> 'productId')::uuid;
    exception when invalid_text_representation then
      raise exception 'Hay un producto que no existe';
    end;
    if v_prod.id is null or (p_only_active and not v_prod.active) then
      raise exception 'Hay un producto que no existe';
    end if;

    begin
      v_qty := floor((v_it ->> 'qty')::numeric);
    exception when invalid_text_representation then
      v_qty := null;
    end;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'Cantidad inválida en %', v_prod.name;
    end if;

    v_price := v_prod.price;
    if p_allow_price and jsonb_typeof(v_it -> 'unitPrice') = 'number' and (v_it ->> 'unitPrice')::numeric >= 0 then
      v_price := round((v_it ->> 'unitPrice')::numeric);
    end if;

    v_pos := v_pos + 1;
    insert into public.order_items (order_id, product_id, name, variant, image, size_label, qty, unit_price, position)
    values (
      p_order_id, v_prod.id, v_prod.name, v_prod.variant,
      (select m.url from public.product_media m where m.product_id = v_prod.id and m.kind = 'image' order by m.position limit 1),
      btrim(coalesce(v_it ->> 'size', '')), v_qty, v_price, v_pos
    )
    returning id into v_row;

    insert into public.order_item_units (order_item_id, variant_id, product_id, group_label, size)
    select v_row, u.variant_id, u.product_id, u.group_label, u.size
    from public.resolve_order_units(v_prod.id, v_it ->> 'size') u;
  end loop;
end;
$$;

-- Descuenta (p_sign = -1) o devuelve (+1) el stock. Nunca queda negativo. Devuelve avisos.
create or replace function public.order_move_stock(p_order_id uuid, p_sign integer)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_warn text[] := '{}'::text[];
  v_u    record;
  v_before integer;
begin
  -- bloquear los talles en orden fijo (evita deadlocks entre pedidos simultáneos)
  perform 1 from public.product_variants
   where id in (select u.variant_id from public.order_item_units u
                  join public.order_items i on i.id = u.order_item_id
                 where i.order_id = p_order_id)
   order by id for update;

  for v_u in
    select i.name, i.qty, u.variant_id, u.size
      from public.order_items i
      join public.order_item_units u on u.order_item_id = i.id
     where i.order_id = p_order_id
     order by i.position, u.id
  loop
    if v_u.variant_id is null then
      v_warn := v_warn || format('%s: el producto o talle ya no existe, no se tocó el stock', v_u.name);
      continue;
    end if;
    select stock into v_before from public.product_variants where id = v_u.variant_id;
    if v_before + p_sign * v_u.qty < 0 then
      v_warn := v_warn || format('%s (%s): no alcanzaba el stock (%s), quedó en 0', v_u.name, v_u.size, v_before);
    end if;
    update public.product_variants
       set stock = greatest(0, stock + p_sign * v_u.qty)
     where id = v_u.variant_id;
  end loop;
  return v_warn;
end;
$$;

create or replace function public.order_recalc(p_order_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders o
     set subtotal = t.subtotal,
         total    = greatest(0, t.subtotal - round(t.subtotal * o.discount_pct / 100) * 100 - o.extra_discount + o.shipping_cost)
    from (select coalesce(sum(unit_price * qty), 0) as subtotal from public.order_items where order_id = p_order_id) t
   where o.id = p_order_id;
$$;

create or replace function public.order_status_label(p_status public.order_status)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 'esperando_pago' then 'Esperando pago'
    when 'pagado'         then 'Para preparar'
    when 'despachado'     then 'Despachado'
    when 'entregado'      then 'Entregado'
    when 'cancelado'      then 'Cancelado'
  end;
$$;

-- Cambio de estado con las reglas de stock (mismo comportamiento que changeStatus() del panel).
create or replace function public.order_change_status(p_order_id uuid, p_status public.order_status, p_extra text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_wants boolean := p_status in ('pagado', 'despachado', 'entregado');
  v_w     text;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.status = p_status then
    return;
  end if;

  if v_wants and not v_order.stock_applied then
    perform public.order_log(p_order_id, 'Se descontó el stock');
    foreach v_w in array public.order_move_stock(p_order_id, -1) loop
      perform public.order_log(p_order_id, '⚠ ' || v_w);
    end loop;
    update public.orders set stock_applied = true where id = p_order_id;
  elsif not v_wants and v_order.stock_applied then
    perform public.order_move_stock(p_order_id, 1);
    update public.orders set stock_applied = false where id = p_order_id;
    perform public.order_log(p_order_id, 'Se devolvió el stock');
  end if;

  perform public.order_log(p_order_id,
    public.order_status_label(v_order.status) || ' → ' || public.order_status_label(p_status)
    || coalesce(' · ' || nullif(p_extra, ''), ''));
  update public.orders set status = p_status where id = p_order_id;
end;
$$;

-- ═════════════════════════════════════════════════════════════
-- API pública (tienda, sin login)
-- ═════════════════════════════════════════════════════════════

-- create_web_order(p_code, p_items, p_customer) — checkout del carrito → WhatsApp.
-- p_code lo genera el navegador (8 letras/números) para poder mandarlo en el mensaje.
-- p_items:    [{ productId, size: "M" | "Campera L / Baggy 42", qty }]
-- p_customer: { name, phone, email?, dni?, paymentMethod: transferencia|efectivo|mercadopago|tarjeta,
--               shipping: { methodId, address, city, province, zip? }, note? }
--             (sin p_customer queda como antes: pedido sin datos, se completan desde el panel)
-- Precios, descuento y envío los calcula la base. Envío gratis si el total con descuento
-- llega a free_shipping_from. Reintentar con el mismo código no duplica el pedido.
-- Devuelve el resumen para armar el mensaje de WhatsApp.
create or replace function public.create_web_order(p_code text, p_items jsonb, p_customer jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid;
  v_short    record;
  v_settings public.store_settings;
  v_method   jsonb;
  v_payment  public.payment_method;
  v_pickup   boolean;
  v_name     text := btrim(coalesce(p_customer ->> 'name', ''));
  v_phone    text := btrim(coalesce(p_customer ->> 'phone', ''));
  v_email    text := btrim(coalesce(p_customer ->> 'email', ''));
  v_ship     jsonb := coalesce(p_customer -> 'shipping', '{}');
  v_order    public.orders;
begin
  if p_code is null or p_code !~ '^[A-Z2-9]{8}$' then
    raise exception 'Código inválido';
  end if;

  select id into v_id from public.orders where code = p_code;
  if not found then
    -- freno a abusos: muchos pedidos web en pocos minutos
    if (select count(*) from public.orders where origin = 'web' and created_at > now() - interval '10 minutes') >= 60 then
      raise exception 'Demasiados pedidos en este momento, probá en unos minutos';
    end if;

    select * into v_settings from public.store_settings where id;

    -- ── datos del cliente ──
    if p_customer is not null then
      if length(v_name) < 2 then
        raise exception 'Ingresá tu nombre';
      end if;
      if v_phone !~ '^[0-9+() -]{8,25}$' then
        raise exception 'Ingresá un teléfono válido (con característica)';
      end if;
      if v_email <> '' and v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
        raise exception 'Revisá el email';
      end if;
      if p_customer ->> 'paymentMethod' not in ('transferencia', 'efectivo', 'mercadopago', 'tarjeta') or p_customer ->> 'paymentMethod' is null then
        raise exception 'Elegí cómo vas a pagar';
      end if;
      v_payment := (p_customer ->> 'paymentMethod')::public.payment_method;
      select m into v_method from jsonb_array_elements(v_settings.shipping_methods) m
       where m ->> 'id' = v_ship ->> 'methodId' limit 1;
      if v_method is null then
        raise exception 'Elegí cómo te llega el pedido';
      end if;
      v_pickup := coalesce((v_method ->> 'pickup')::boolean, false);
      if not v_pickup and (btrim(coalesce(v_ship ->> 'address', '')) = '' or btrim(coalesce(v_ship ->> 'city', '')) = ''
                           or btrim(coalesce(v_ship ->> 'province', '')) = '') then
        raise exception 'Completá dirección, ciudad y provincia para el envío';
      end if;
    end if;

    insert into public.orders (code, origin) values (p_code, 'web') returning id into v_id;
    perform public.order_set_items(v_id, p_items, false, true);

    -- no tiene sentido registrar un talle que ya no hay
    select i.name, u.size, v.stock into v_short
      from public.order_item_units u
      join public.order_items i      on i.id = u.order_item_id
      join public.product_variants v on v.id = u.variant_id
     where i.order_id = v_id
     group by v.id, i.name, u.size, v.stock
    having sum(i.qty) > v.stock
     limit 1;
    if found then
      if v_short.stock = 0 then
        raise exception '% talle % está agotado', v_short.name, v_short.size;
      end if;
      raise exception 'De % talle % quedan solo %', v_short.name, v_short.size, v_short.stock;
    end if;

    if p_customer is not null then
      update public.orders set
        payment_method        = v_payment,
        discount_pct          = case when v_payment in ('transferencia', 'efectivo') then v_settings.transfer_discount else 0 end,
        customer_name         = left(v_name, 120),
        customer_phone        = left(v_phone, 40),
        customer_email        = left(v_email, 160),
        customer_dni          = left(btrim(coalesce(p_customer ->> 'dni', '')), 20),
        shipping_method_id    = v_method ->> 'id',
        shipping_method_label = coalesce(v_method ->> 'label', ''),
        shipping_pickup       = v_pickup,
        shipping_address      = case when v_pickup then '' else left(btrim(coalesce(v_ship ->> 'address', '')), 200) end,
        shipping_city         = case when v_pickup then '' else left(btrim(coalesce(v_ship ->> 'city', '')), 80) end,
        shipping_province     = case when v_pickup then '' else left(btrim(coalesce(v_ship ->> 'province', '')), 80) end,
        shipping_zip          = case when v_pickup then '' else left(btrim(coalesce(v_ship ->> 'zip', '')), 12) end,
        note                  = left(btrim(coalesce(p_customer ->> 'note', '')), 1000)
      where id = v_id;
      perform public.order_recalc(v_id);
      -- envío: precio del método, gratis si el total con descuento llega al mínimo
      update public.orders o set shipping_cost =
        case when v_pickup then 0
             when o.subtotal - round(o.subtotal * o.discount_pct / 100) * 100 >= v_settings.free_shipping_from then 0
             else greatest(0, coalesce((v_method ->> 'price')::numeric, 0)) end
      where o.id = v_id;
    end if;

    perform public.order_recalc(v_id);
    perform public.order_log(v_id, case when p_customer is null then 'Pedido iniciado desde la web (carrito → WhatsApp)'
                                        else 'Pedido hecho desde la web con los datos del cliente' end);
  end if;

  select * into v_order from public.orders where id = v_id;
  return jsonb_build_object(
    'code',           v_order.code,
    'subtotal',       v_order.subtotal,
    'discount',       round(v_order.subtotal * v_order.discount_pct / 100) * 100,
    'shippingCost',   v_order.shipping_cost,
    'freeShipping',   v_order.shipping_method_id <> '' and not v_order.shipping_pickup and v_order.shipping_cost = 0,
    'total',          v_order.total,
    'paymentMethod',  v_order.payment_method,
    'shippingLabel',  v_order.shipping_method_label
  );
end;
$$;

-- create_return(p) — formulario público /arrepentimiento.
-- p: { name, email, phone, dni, orderCode?, purchaseDate? (YYYY-MM-DD), reason? }
create or replace function public.create_return(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code  text;
  v_date  date;
  v_email text := btrim(coalesce(p ->> 'email', ''));
  v_order text := upper(regexp_replace(btrim(coalesce(p ->> 'orderCode', '')), '^#', ''));
  v_id    uuid;
begin
  if btrim(coalesce(p ->> 'name', '')) = '' or v_email = '' or btrim(coalesce(p ->> 'phone', '')) = '' or btrim(coalesce(p ->> 'dni', '')) = '' then
    raise exception 'Completá nombre, email, teléfono y DNI.';
  end if;
  if v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Revisá el email.';
  end if;
  begin
    v_date := nullif(btrim(coalesce(p ->> 'purchaseDate', '')), '')::date;
  exception when others then
    raise exception 'Revisá la fecha de compra.';
  end;
  if v_order = '' and v_date is null then
    raise exception 'Indicá el número de pedido o la fecha de compra.';
  end if;
  if (select count(*) from public.return_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Hay demasiadas solicitudes en este momento. Probá más tarde o escribinos por WhatsApp.';
  end if;

  loop
    v_code := public.random_code(6);
    exit when not exists (select 1 from public.return_requests where code = v_code);
  end loop;

  insert into public.return_requests (code, name, email, phone, dni, order_code, purchase_date, reason)
  values (v_code, left(btrim(p ->> 'name'), 120), left(v_email, 160), left(btrim(p ->> 'phone'), 40),
          left(btrim(p ->> 'dni'), 20), left(v_order, 20), v_date, left(btrim(coalesce(p ->> 'reason', '')), 1500))
  returning id into v_id;
  insert into public.return_events (return_id, text) values (v_id, 'Solicitud recibida desde la web');
  return v_code;
end;
$$;

-- ═════════════════════════════════════════════════════════════
-- API del panel (solo admin)
-- ═════════════════════════════════════════════════════════════

create or replace function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
end;
$$;

-- admin_save_order(p_id, p) — crea (p_id null) o edita un pedido.
-- p: { origin, status?, paymentMethod, customer {name,phone,email,dni},
--      shipping {methodId,address,city,province,zip,cost,tracking},
--      items [{productId,size,qty,unitPrice?}], discountPct (null = automático),
--      extraDiscount, note, internalNote }
create or replace function public.admin_save_order(p_id uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.store_settings;
  v_order    public.orders;
  v_method   jsonb;
  v_payment  public.payment_method;
  v_origin   public.order_origin;
  v_status   public.order_status;
  v_pct      numeric;
  v_before   text;
  v_after    text;
  v_changed  boolean := false;
  v_w        text;
  v_code     text;
begin
  perform public.require_admin();
  select * into v_settings from public.store_settings where id;

  v_origin  := case when p ->> 'origin' in ('web', 'whatsapp', 'instagram', 'local') then (p ->> 'origin')::public.order_origin else 'whatsapp' end;
  v_payment := case when p ->> 'paymentMethod' in ('a_definir', 'transferencia', 'efectivo', 'mercadopago', 'tarjeta')
                    then (p ->> 'paymentMethod')::public.payment_method else 'a_definir' end;
  select m into v_method from jsonb_array_elements(v_settings.shipping_methods) m
   where m ->> 'id' = p -> 'shipping' ->> 'methodId' limit 1;

  if p ? 'discountPct' and jsonb_typeof(p -> 'discountPct') = 'number' then
    v_pct := least(0.9, greatest(0, (p ->> 'discountPct')::numeric));
  else
    v_pct := case when v_payment in ('transferencia', 'efectivo') then v_settings.transfer_discount else 0 end;
  end if;

  if p_id is null then
    loop
      v_code := public.random_code(8);
      exit when not exists (select 1 from public.orders where code = v_code);
    end loop;
    insert into public.orders (code, origin) values (v_code, v_origin) returning * into v_order;
    perform public.order_set_items(v_order.id, p -> 'items', true, false);
    perform public.order_log(v_order.id, 'Pedido cargado desde el panel');
  else
    select * into v_order from public.orders where id = p_id for update;
    if not found then
      raise exception 'El pedido no existe';
    end if;
    select string_agg(concat_ws('|', product_id, size_label, qty, unit_price), ',' order by position)
      into v_before from public.order_items where order_id = p_id;

    -- se arman los renglones nuevos y se comparan con los anteriores
    if v_order.stock_applied then
      perform public.order_move_stock(p_id, 1);
    end if;
    perform public.order_set_items(p_id, p -> 'items', true, false);
    select string_agg(concat_ws('|', product_id, size_label, qty, unit_price), ',' order by position)
      into v_after from public.order_items where order_id = p_id;
    v_changed := v_before is distinct from v_after;
    if v_order.stock_applied then
      foreach v_w in array public.order_move_stock(p_id, -1) loop
        if v_changed then
          perform public.order_log(p_id, '⚠ ' || v_w);
        end if;
      end loop;
    end if;
  end if;

  update public.orders set
    origin                = v_origin,
    payment_method        = v_payment,
    customer_name         = left(btrim(coalesce(p -> 'customer' ->> 'name', '')), 120),
    customer_phone        = left(btrim(coalesce(p -> 'customer' ->> 'phone', '')), 40),
    customer_email        = left(btrim(coalesce(p -> 'customer' ->> 'email', '')), 160),
    customer_dni          = left(btrim(coalesce(p -> 'customer' ->> 'dni', '')), 20),
    shipping_method_id    = coalesce(v_method ->> 'id', ''),
    shipping_method_label = coalesce(v_method ->> 'label', ''),
    shipping_pickup       = coalesce((v_method ->> 'pickup')::boolean, false),
    shipping_address      = left(btrim(coalesce(p -> 'shipping' ->> 'address', '')), 200),
    shipping_city         = left(btrim(coalesce(p -> 'shipping' ->> 'city', '')), 80),
    shipping_province     = left(btrim(coalesce(p -> 'shipping' ->> 'province', '')), 80),
    shipping_zip          = left(btrim(coalesce(p -> 'shipping' ->> 'zip', '')), 12),
    shipping_cost         = case when coalesce((v_method ->> 'pickup')::boolean, false) then 0
                                 else greatest(0, round(coalesce(nullif(p -> 'shipping' ->> 'cost', '')::numeric, 0))) end,
    tracking              = left(btrim(coalesce(p -> 'shipping' ->> 'tracking', '')), 80),
    discount_pct          = v_pct,
    extra_discount        = greatest(0, round(coalesce(nullif(p ->> 'extraDiscount', '')::numeric, 0))),
    note                  = left(btrim(coalesce(p ->> 'note', '')), 1000),
    internal_note         = left(btrim(coalesce(p ->> 'internalNote', '')), 2000)
  where id = v_order.id;
  perform public.order_recalc(v_order.id);

  if p_id is null then
    v_status := case when p ->> 'status' in ('esperando_pago', 'pagado', 'despachado', 'entregado', 'cancelado')
                     then (p ->> 'status')::public.order_status else 'esperando_pago' end;
    if v_status <> 'esperando_pago' then
      perform public.order_change_status(v_order.id, v_status);
    end if;
  else
    perform public.order_log(v_order.id, case when v_changed then 'Se editaron los datos y las prendas' else 'Se editaron los datos' end);
  end if;

  return jsonb_build_object('id', v_order.id, 'code', v_order.code);
end;
$$;

create or replace function public.admin_set_order_status(p_id uuid, p_status public.order_status, p_tracking text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tracking text;
begin
  perform public.require_admin();
  if not exists (select 1 from public.orders where id = p_id) then
    raise exception 'El pedido no existe';
  end if;
  if p_tracking is not null then
    update public.orders set tracking = left(btrim(p_tracking), 80) where id = p_id;
  end if;
  select tracking into v_tracking from public.orders where id = p_id;
  perform public.order_change_status(p_id, p_status,
    case when p_status = 'despachado' and v_tracking <> '' then 'seguimiento ' || v_tracking end);
end;
$$;

create or replace function public.admin_set_order_payment(p_id uuid, p_method public.payment_method)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.orders
     set payment_method = p_method,
         discount_pct   = case when p_method in ('transferencia', 'efectivo')
                               then (select transfer_discount from public.store_settings where id) else 0 end
   where id = p_id;
  if not found then
    raise exception 'El pedido no existe';
  end if;
  perform public.order_recalc(p_id);
  perform public.order_log(p_id, 'Medio de pago: ' || p_method);
end;
$$;

create or replace function public.admin_set_return_status(p_id uuid, p_status public.return_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.return_status;
  lbl   jsonb := jsonb '{"pendiente":"Pendiente","en_proceso":"En proceso","resuelto":"Resuelto","rechazado":"Rechazado"}';
begin
  perform public.require_admin();
  select status into v_old from public.return_requests where id = p_id for update;
  if not found then
    raise exception 'La solicitud no existe';
  end if;
  if v_old = p_status then
    return;
  end if;
  update public.return_requests set status = p_status where id = p_id;
  insert into public.return_events (return_id, text) values (p_id, (lbl ->> v_old::text) || ' → ' || (lbl ->> p_status::text));
end;
$$;

-- ── permisos de ejecución ──────────────────────────────────
revoke execute on function public.random_code(integer)                                   from public, anon, authenticated;
revoke execute on function public.order_log(uuid, text)                                   from public, anon, authenticated;
revoke execute on function public.resolve_order_units(uuid, text)                         from public, anon, authenticated;
revoke execute on function public.order_set_items(uuid, jsonb, boolean, boolean)          from public, anon, authenticated;
revoke execute on function public.order_move_stock(uuid, integer)                         from public, anon, authenticated;
revoke execute on function public.order_recalc(uuid)                                      from public, anon, authenticated;
revoke execute on function public.order_change_status(uuid, public.order_status, text)    from public, anon, authenticated;
revoke execute on function public.require_admin()                                         from public, anon;

revoke execute on function public.create_web_order(text, jsonb, jsonb) from public;
grant  execute on function public.create_web_order(text, jsonb, jsonb) to anon, authenticated;
revoke execute on function public.create_return(jsonb)          from public;
grant  execute on function public.create_return(jsonb)          to anon, authenticated;

revoke execute on function public.admin_save_order(uuid, jsonb)                                  from public, anon;
revoke execute on function public.admin_set_order_status(uuid, public.order_status, text)        from public, anon;
revoke execute on function public.admin_set_order_payment(uuid, public.payment_method)           from public, anon;
revoke execute on function public.admin_set_return_status(uuid, public.return_status)            from public, anon;
grant  execute on function public.admin_save_order(uuid, jsonb)                                  to authenticated;
grant  execute on function public.admin_set_order_status(uuid, public.order_status, text)        to authenticated;
grant  execute on function public.admin_set_order_payment(uuid, public.payment_method)           to authenticated;
grant  execute on function public.admin_set_return_status(uuid, public.return_status)            to authenticated;
grant  execute on function public.require_admin()                                                to authenticated;
