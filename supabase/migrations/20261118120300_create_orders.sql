-- ─────────────────────────────────────────────────────────────
-- NAREL — Pedidos
-- Flujo: el cliente arma el carrito → create_order() guarda el pedido 'pending'
-- con precios calculados acá (nunca los del navegador) → la web abre WhatsApp con
-- el código (NRL-0001). El admin confirma desde el panel → update_order_status()
-- descuenta el stock. Cancelar un pedido confirmado devuelve el stock.
-- ─────────────────────────────────────────────────────────────

create type public.order_status    as enum ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled');
create type public.payment_method  as enum ('transfer', 'cash', 'mercadopago', 'card');
create type public.shipping_method as enum ('correo_argentino', 'via_cargo', 'pickup');

create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  number            bigint generated always as identity unique,
  code              text generated always as ('NRL-' || lpad(number::text, 4, '0')) stored unique,
  status            public.order_status not null default 'pending',

  customer_name     text not null check (length(btrim(customer_name)) between 2 and 120),
  customer_phone    text not null check (customer_phone ~ '^[0-9+() -]{6,25}$'),
  customer_email    text check (customer_email is null or customer_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  customer_notes    text check (customer_notes is null or length(customer_notes) <= 1000),

  payment_method    public.payment_method not null,
  shipping_method   public.shipping_method not null,
  shipping_address  text check (shipping_address is null or length(shipping_address) <= 500),

  -- foto de los precios al momento del pedido
  transfer_discount numeric(4,3)  not null,
  subtotal_list     numeric(12,2) not null default 0 check (subtotal_list >= 0),
  subtotal_transfer numeric(12,2) not null default 0 check (subtotal_transfer >= 0),
  total             numeric(12,2) not null default 0 check (total >= 0),
  free_shipping     boolean not null default false,
  shipping_cost     numeric(12,2) check (shipping_cost is null or shipping_cost >= 0),

  admin_notes       text,
  stock_applied     boolean not null default false,

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  confirmed_at      timestamptz,
  shipped_at        timestamptz,
  delivered_at      timestamptz,
  cancelled_at      timestamptz
);
comment on column public.orders.total         is 'subtotal_transfer si paga por transferencia/efectivo, si no subtotal_list. Sin envío.';
comment on column public.orders.shipping_cost is 'Lo carga el admin al cotizar el envío (null = a cotizar o gratis).';
comment on column public.orders.stock_applied is 'true = el stock ya se descontó (al confirmar).';

create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_created_idx        on public.orders (created_at desc);

create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders (id) on delete cascade,
  product_id          uuid references public.products (id) on delete set null,
  product_name        text not null,
  product_variant     text not null default '',
  size_label          text not null default '',
  qty                 integer not null check (qty between 1 and 10),
  unit_price          numeric(12,2) not null check (unit_price >= 0),
  unit_price_transfer numeric(12,2) not null check (unit_price_transfer >= 0),
  line_total          numeric(12,2) generated always as (unit_price * qty) stored,
  line_total_transfer numeric(12,2) generated always as (unit_price_transfer * qty) stored,
  position            integer not null default 0
);
create index order_items_order_id_idx   on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

-- Qué talle concreto (variant) se lleva cada línea. Prenda suelta: 1 fila. Conjunto: 1 por prenda.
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

-- ─────────────────────────────────────────────────────────────
-- create_order(p_customer, p_items)  — la llama la tienda (anon)
--
-- p_customer: { "name", "phone", "email"?, "notes"?, "address"?,
--               "payment_method": transfer|cash|mercadopago|card,
--               "shipping_method": correo_argentino|via_cargo|pickup }
-- p_items:    [ { "product_id": uuid, "qty": 1..10,
--                 "sizes": { "Talle": "M" } } ]          ← prenda suelta
--             [ { ..., "sizes": { "Campera": "M", "Baggy": "42" } } ] ← conjunto
--
-- Devuelve: { id, code, total, subtotal_list, subtotal_transfer, free_shipping, items[] }
-- No reserva stock: solo verifica que haya. El stock se descuenta al confirmar.
-- ─────────────────────────────────────────────────────────────
create or replace function public.create_order(p_customer jsonb, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings    public.store_settings;
  v_payment     public.payment_method;
  v_shipping    public.shipping_method;
  v_name        text := btrim(coalesce(p_customer ->> 'name', ''));
  v_phone       text := btrim(coalesce(p_customer ->> 'phone', ''));
  v_order_id    uuid;
  v_order       public.orders;
  v_item        jsonb;
  v_item_row_id uuid;
  v_product_id  uuid;
  v_product     public.products;
  v_qty         integer;
  v_sizes       jsonb;
  v_size        text;
  v_variant_id  uuid;
  v_comp        record;
  v_group       record;
  v_only_sizes  text[];
  v_labeled     text[];
  v_unit_tr     numeric;
  v_sub_list    numeric := 0;
  v_sub_tr      numeric := 0;
  v_pos         integer := 0;
  v_short       record;
begin
  -- ── validación de entrada ──
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 20 then
    raise exception 'Demasiados productos en un solo pedido';
  end if;
  if p_customer is null or jsonb_typeof(p_customer) <> 'object' then
    raise exception 'Faltan los datos del cliente';
  end if;
  if length(v_name) < 2 then
    raise exception 'Ingresá tu nombre';
  end if;
  if v_phone !~ '^[0-9+() -]{6,25}$' then
    raise exception 'Ingresá un teléfono válido';
  end if;

  begin
    v_payment  := (p_customer ->> 'payment_method')::public.payment_method;
    v_shipping := (p_customer ->> 'shipping_method')::public.shipping_method;
  exception when invalid_text_representation then
    raise exception 'Medio de pago o de envío inválido';
  end;
  if v_payment is null or v_shipping is null then
    raise exception 'Elegí medio de pago y de envío';
  end if;

  select * into v_settings from public.store_settings where id;

  insert into public.orders (
    customer_name, customer_phone, customer_email, customer_notes, shipping_address,
    payment_method, shipping_method, transfer_discount
  ) values (
    v_name, v_phone,
    nullif(btrim(coalesce(p_customer ->> 'email', '')), ''),
    nullif(btrim(coalesce(p_customer ->> 'notes', '')), ''),
    nullif(btrim(coalesce(p_customer ->> 'address', '')), ''),
    v_payment, v_shipping, v_settings.transfer_discount
  )
  returning id into v_order_id;

  -- ── líneas ──
  for v_item in select value from jsonb_array_elements(p_items) loop
    begin
      v_product_id := (v_item ->> 'product_id')::uuid;
      v_qty        := (v_item ->> 'qty')::integer;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Producto o cantidad inválidos';
    end;
    if v_qty is null or v_qty < 1 or v_qty > 10 then
      raise exception 'La cantidad tiene que ser entre 1 y 10';
    end if;

    select * into v_product from public.products where id = v_product_id and active;
    if not found then
      raise exception 'Uno de los productos ya no está disponible';
    end if;
    if v_product.sold_out then
      raise exception '% está agotado', v_product.name;
    end if;

    v_sizes := coalesce(v_item -> 'sizes', '{}'::jsonb);
    if jsonb_typeof(v_sizes) <> 'object' then
      raise exception 'Talles inválidos';
    end if;

    v_unit_tr := public.transfer_price(v_product.price, v_settings.transfer_discount);
    v_pos := v_pos + 1;
    v_only_sizes := '{}';
    v_labeled := '{}';

    insert into public.order_items (order_id, product_id, product_name, product_variant, qty, unit_price, unit_price_transfer, position)
    values (v_order_id, v_product.id, v_product.name, v_product.variant, v_qty, v_product.price, v_unit_tr, v_pos)
    returning id into v_item_row_id;

    if exists (select 1 from public.product_set_items where set_id = v_product.id) then
      -- conjunto: un talle por cada prenda
      for v_comp in
        select si.item_id, si.group_label, p.active, p.sold_out
        from public.product_set_items si
        join public.products p on p.id = si.item_id
        where si.set_id = v_product.id
        order by si.position, si.group_label
      loop
        if not v_comp.active or v_comp.sold_out then
          raise exception 'Una prenda de % está agotada', v_product.name;
        end if;
        v_size := v_sizes ->> v_comp.group_label;
        if v_size is null or btrim(v_size) = '' then
          raise exception 'Elegí el talle de % (%)', v_comp.group_label, v_product.name;
        end if;
        select id into v_variant_id
        from public.product_variants
        where product_id = v_comp.item_id and size = v_size
        order by group_position
        limit 1;
        if v_variant_id is null then
          raise exception 'El talle % de % no existe', v_size, v_comp.group_label;
        end if;
        insert into public.order_item_units (order_item_id, variant_id, product_id, group_label, size)
        values (v_item_row_id, v_variant_id, v_comp.item_id, v_comp.group_label, v_size);
        v_only_sizes := v_only_sizes || v_size;
        v_labeled    := v_labeled || (v_comp.group_label || ' ' || v_size);
      end loop;
    else
      -- prenda suelta: un talle por grupo (normalmente solo "Talle")
      for v_group in
        select group_label
        from public.product_variants
        where product_id = v_product.id
        group by group_label
        order by min(group_position), group_label
      loop
        v_size := v_sizes ->> v_group.group_label;
        if v_size is null or btrim(v_size) = '' then
          raise exception 'Elegí el talle de %', v_product.name;
        end if;
        select id into v_variant_id
        from public.product_variants
        where product_id = v_product.id and group_label = v_group.group_label and size = v_size;
        if v_variant_id is null then
          raise exception 'El talle % de % no existe', v_size, v_product.name;
        end if;
        insert into public.order_item_units (order_item_id, variant_id, product_id, group_label, size)
        values (v_item_row_id, v_variant_id, v_product.id, v_group.group_label, v_size);
        v_only_sizes := v_only_sizes || v_size;
        v_labeled    := v_labeled || (v_group.group_label || ' ' || v_size);
      end loop;
    end if;

    -- mismo texto que sizeLabel() del front: "M" o "Campera M / Baggy 42"
    update public.order_items
    set size_label = case when cardinality(v_only_sizes) = 1 then v_only_sizes[1]
                          else array_to_string(v_labeled, ' / ') end
    where id = v_item_row_id;

    v_sub_list := v_sub_list + v_product.price * v_qty;
    v_sub_tr   := v_sub_tr + v_unit_tr * v_qty;
  end loop;

  -- ── stock (sumando todas las líneas que usan el mismo talle) ──
  select p.name, v.size, v.stock
  into v_short
  from public.order_item_units u
  join public.order_items i      on i.id = u.order_item_id
  join public.product_variants v on v.id = u.variant_id
  join public.products p         on p.id = v.product_id
  where i.order_id = v_order_id
  group by v.id, p.name, v.size, v.stock
  having sum(i.qty) > v.stock
  limit 1;
  if found then
    if v_short.stock = 0 then
      raise exception '% talle % está agotado', v_short.name, v_short.size;
    end if;
    raise exception 'De % talle % quedan solo %', v_short.name, v_short.size, v_short.stock;
  end if;

  update public.orders
  set subtotal_list     = v_sub_list,
      subtotal_transfer = v_sub_tr,
      total             = case when v_payment in ('transfer', 'cash') then v_sub_tr else v_sub_list end,
      free_shipping     = v_sub_tr >= v_settings.free_shipping_from
  where id = v_order_id
  returning * into v_order;

  return jsonb_build_object(
    'id',                v_order.id,
    'code',              v_order.code,
    'status',            v_order.status,
    'payment_method',    v_order.payment_method,
    'shipping_method',   v_order.shipping_method,
    'subtotal_list',     v_order.subtotal_list,
    'subtotal_transfer', v_order.subtotal_transfer,
    'total',             v_order.total,
    'free_shipping',     v_order.free_shipping,
    'items', (
      select jsonb_agg(jsonb_build_object(
        'product_name', i.product_name, 'product_variant', i.product_variant,
        'size_label', i.size_label, 'qty', i.qty,
        'unit_price', i.unit_price, 'unit_price_transfer', i.unit_price_transfer,
        'line_total', i.line_total, 'line_total_transfer', i.line_total_transfer
      ) order by i.position)
      from public.order_items i where i.order_id = v_order.id
    )
  );
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- update_order_status(p_order_id, p_status)  — solo admin (panel)
--   pending   → confirmed (descuenta stock) | cancelled
--   confirmed → shipped | delivered (retiro en local) | cancelled (devuelve stock)
--   shipped   → delivered
-- Idempotente: pedir el mismo estado que ya tiene no hace nada.
-- ─────────────────────────────────────────────────────────────
create or replace function public.update_order_status(p_order_id uuid, p_status public.order_status)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_short record;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'El pedido no existe';
  end if;

  if v_order.status = p_status then
    return v_order;
  end if;

  if not (
       (v_order.status = 'pending'   and p_status in ('confirmed', 'cancelled'))
    or (v_order.status = 'confirmed' and p_status in ('shipped', 'delivered', 'cancelled'))
    or (v_order.status = 'shipped'   and p_status = 'delivered')
  ) then
    raise exception 'No se puede pasar un pedido de % a %', v_order.status, p_status;
  end if;

  if p_status = 'confirmed' then
    if exists (
      select 1 from public.order_item_units u
      join public.order_items i on i.id = u.order_item_id
      where i.order_id = v_order.id and u.variant_id is null
    ) then
      raise exception 'Un talle de este pedido fue borrado del catálogo';
    end if;

    -- bloquear los talles en orden fijo (evita deadlocks entre confirmaciones simultáneas)
    perform 1 from public.product_variants
    where id in (
      select u.variant_id from public.order_item_units u
      join public.order_items i on i.id = u.order_item_id
      where i.order_id = v_order.id
    )
    order by id
    for update;

    select p.name, v.size, v.stock
    into v_short
    from public.order_item_units u
    join public.order_items i      on i.id = u.order_item_id
    join public.product_variants v on v.id = u.variant_id
    join public.products p         on p.id = v.product_id
    where i.order_id = v_order.id
    group by v.id, p.name, v.size, v.stock
    having sum(i.qty) > v.stock
    limit 1;
    if found then
      raise exception 'Sin stock para confirmar: % talle % (quedan %)', v_short.name, v_short.size, v_short.stock;
    end if;

    update public.product_variants v
    set stock = v.stock - w.qty
    from (
      select u.variant_id, sum(i.qty) as qty
      from public.order_item_units u
      join public.order_items i on i.id = u.order_item_id
      where i.order_id = v_order.id
      group by u.variant_id
    ) w
    where v.id = w.variant_id;

    v_order.stock_applied := true;
    v_order.confirmed_at  := now();

  elsif p_status = 'cancelled' then
    if v_order.stock_applied then
      update public.product_variants v
      set stock = v.stock + w.qty
      from (
        select u.variant_id, sum(i.qty) as qty
        from public.order_item_units u
        join public.order_items i on i.id = u.order_item_id
        where i.order_id = v_order.id and u.variant_id is not null
        group by u.variant_id
      ) w
      where v.id = w.variant_id;
      v_order.stock_applied := false;
    end if;
    v_order.cancelled_at := now();

  elsif p_status = 'shipped' then
    v_order.shipped_at := now();

  elsif p_status = 'delivered' then
    v_order.delivered_at := now();
  end if;

  update public.orders
  set status        = p_status,
      stock_applied = v_order.stock_applied,
      confirmed_at  = v_order.confirmed_at,
      shipped_at    = v_order.shipped_at,
      delivered_at  = v_order.delivered_at,
      cancelled_at  = v_order.cancelled_at
  where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

revoke execute on function public.create_order(jsonb, jsonb) from public;
grant  execute on function public.create_order(jsonb, jsonb) to anon, authenticated;

revoke execute on function public.update_order_status(uuid, public.order_status) from public, anon;
grant  execute on function public.update_order_status(uuid, public.order_status) to authenticated;
