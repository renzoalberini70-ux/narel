-- ─────────────────────────────────────────────────────────────
-- Combos del Sector 2x1 en los pedidos de la web.
--
-- Hasta ahora el combo se arreglaba a mano ("Descuento manual"): el carrito cobraba las prendas sueltas.
-- Ahora la base arma los combos con las prendas del pedido y los cobra según el medio de pago:
--   efectivo / transferencia → precio promocional (promos.total)
--   tarjeta                  → precio de lista del combo (ver combo_price)
-- Las prendas de un combo con no_transfer_discount (Boxys) valen lo mismo sueltas en efectivo, transferencia o tarjeta:
-- no llevan el % OFF por transferencia ni sueltas ni en combo.
-- El % OFF por transferencia no se suma al combo y el combo nunca sale más caro que las prendas sueltas.
-- Misma cuenta en el sitio: lib/combos.ts
-- ─────────────────────────────────────────────────────────────

alter table public.promos add column no_transfer_discount boolean not null default false;
comment on column public.promos.no_transfer_discount is 'Las prendas de este combo no llevan el % OFF por transferencia / efectivo.';
-- 'bermudas' es el combo que hoy se usa para Boxy
update public.promos set no_transfer_discount = true where slug = 'boxys' or title ilike 'box%';

alter table public.orders
  add column combo_fixed    numeric(12,2) not null default 0 check (combo_fixed >= 0),
  add column rest_fixed     numeric(12,2) not null default 0 check (rest_fixed >= 0),
  add column combo_list     numeric(12,2) not null default 0 check (combo_list >= 0),
  add column combo_total    numeric(12,2) not null default 0 check (combo_total >= 0),
  add column combo_discount numeric(12,2) not null default 0 check (combo_discount >= 0);
comment on column public.orders.combo_list     is 'Suma de lista de las prendas que entraron en un combo.';
comment on column public.orders.combo_total    is 'Suma de los combos a precio promocional (efectivo / transferencia).';
comment on column public.orders.combo_discount is 'combo_list menos lo que se cobra por los combos con este medio de pago. Lo calcula order_recalc.';

comment on column public.orders.combo_fixed    is 'Parte de combo_list que no lleva el % OFF por transferencia.';
comment on column public.orders.rest_fixed     is 'Prendas fuera de combo que no llevan el % OFF por transferencia.';

-- Precio de un combo según el medio de pago. Mercado Pago va como crédito: ahí adentro se puede pagar con crédito.
create or replace function public.combo_price(p_total numeric, p_method text)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select round(p_total * case when p_method in ('tarjeta', 'mercadopago') then 1.36 when p_method = 'debito' then 1.10 else 1 end);
$$;

-- Arma todos los combos completos posibles con las prendas del pedido, empezando por las más caras,
-- y separa lo que no lleva el % OFF. Con p_combos = false (pedidos del panel) solo hace lo segundo.
create or replace function public.order_apply_combos(p_order_id uuid, p_combos boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_list  numeric;
  v_total numeric;
  v_fixed numeric;
  v_all   numeric;
begin
  select coalesce(sum(i.unit_price * i.qty), 0) into v_all
    from public.order_items i
    join public.products p on p.id = i.product_id
    join public.promos pr  on pr.id = p.promo_id and pr.no_transfer_discount
   where i.order_id = p_order_id;

  select coalesce(sum(c.list), 0), coalesce(sum(c.total), 0), coalesce(sum(c.list) filter (where c.fixed), 0) into v_list, v_total, v_fixed
    from (
      select sum(u.unit_price) as list, (count(*) / u.need) * u.promo_total as total, u.fixed
        from (
          select pr.id as promo_id, pr.qty as need, pr.total as promo_total, pr.no_transfer_discount as fixed, i.unit_price,
                 row_number() over (partition by pr.id order by i.unit_price desc, i.position) as rn,
                 count(*)     over (partition by pr.id) as n
            from public.order_items i
            join public.products p on p.id = i.product_id
            join public.promos pr  on pr.id = p.promo_id and pr.active
           cross join lateral generate_series(1, i.qty)
           where p_combos and i.order_id = p_order_id
             and (select coalesce((s.home_sections ->> 'promos')::boolean, true) from public.store_settings s where s.id)
        ) u
       where u.rn <= (u.n / u.need) * u.need
       group by u.promo_id, u.need, u.promo_total, u.fixed
    ) c;
  update public.orders set combo_list = v_list, combo_total = v_total, combo_fixed = v_fixed, rest_fixed = v_all - v_fixed where id = p_order_id;
end;
$$;
revoke execute on function public.order_apply_combos(uuid, boolean) from public, anon, authenticated;

create or replace function public.order_recalc(p_order_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders o
     set subtotal       = t.subtotal,
         combo_discount = c.off,
         total          = greatest(0, t.subtotal - round((t.subtotal - o.combo_list - o.rest_fixed) * o.discount_pct / 100) * 100 - c.off - o.extra_discount + o.shipping_cost)
    from (select coalesce(sum(unit_price * qty), 0) as subtotal from public.order_items where order_id = p_order_id) t,
         lateral (
           select case when x.combo_total > 0
                       then x.combo_list - least(public.combo_price(x.combo_total, x.payment_method::text),
                                                 x.combo_list - round((x.combo_list - x.combo_fixed) * x.discount_pct / 100) * 100)
                       else 0 end as off
             from public.orders x where x.id = p_order_id) c
   where o.id = p_order_id;
$$;

-- ── funciones que ya existían: solo cambia lo de los combos y el débito ──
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
  v_payment := case when p ->> 'paymentMethod' in ('a_definir', 'transferencia', 'efectivo', 'mercadopago', 'tarjeta', 'debito')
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
  -- si cambiaron las prendas se rehace la cuenta; los combos solo se vuelven a armar si el pedido ya los tenía
  if p_id is null or v_changed then
    perform public.order_apply_combos(v_order.id, v_order.combo_total > 0);
  end if;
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
  v_zone     record;
  v_price    numeric;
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
      if p_customer ->> 'paymentMethod' not in ('transferencia', 'efectivo', 'mercadopago', 'tarjeta', 'debito') or p_customer ->> 'paymentMethod' is null then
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
      -- precio del envío según la zona del código postal (métodos con precios por zona)
      v_price := greatest(0, coalesce((v_method ->> 'price')::numeric, 0));
      if not v_pickup and jsonb_typeof(v_method -> 'zones') = 'array' then
        select * into v_zone from public.shipping_zone(v_ship ->> 'zip');
        if v_zone.zone is null then
          raise exception 'Revisá el código postal: no lo reconocemos';
        end if;
        if coalesce(jsonb_typeof(v_method -> 'zones' -> (v_zone.zone - 1)), 'null') <> 'number' then
          raise exception '% no llega a tu código postal: elegí otra forma de envío', v_method ->> 'label';
        end if;
        v_price := greatest(0, (v_method -> 'zones' ->> (v_zone.zone - 1))::numeric);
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
      perform public.order_apply_combos(v_id);
      perform public.order_recalc(v_id);
      -- envío: precio del método, gratis si el total de las prendas llega al mínimo (acá total todavía no tiene envío)
      update public.orders o set shipping_cost =
        case when v_pickup then 0
             when o.total >= v_settings.free_shipping_from then 0
             else v_price end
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
    'discount',       round((v_order.subtotal - v_order.combo_list - v_order.rest_fixed) * v_order.discount_pct / 100) * 100,
    'shippingCost',   v_order.shipping_cost,
    'freeShipping',   v_order.shipping_method_id <> '' and not v_order.shipping_pickup and v_order.shipping_cost = 0,
    'total',          v_order.total,
    'paymentMethod',  v_order.payment_method,
    'shippingLabel',  v_order.shipping_method_label
  );
end;
$$;

create or replace function public.web_order_status(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_pay   public.payments;
  v_info  text;
begin
  select * into v_order from public.orders where code = upper(btrim(coalesce(p_code, ''))) and origin = 'web';
  if not found then
    return null;
  end if;

  select * into v_pay from public.payments where order_id = v_order.id
   order by (status = 'approved') desc, updated_at desc limit 1;

  if v_order.payment_method = 'transferencia' and v_order.status = 'esperando_pago' then
    select transfer_info into v_info from public.store_settings where id;
  end if;

  return jsonb_build_object(
    'code',          v_order.code,
    'status',        v_order.status,
    'paymentMethod', v_order.payment_method,
    'createdAt',     v_order.created_at,
    'paidAt',        v_order.paid_at,
    'firstName',     split_part(v_order.customer_name, ' ', 1),
    'subtotal',      v_order.subtotal,
    'discount',      round((v_order.subtotal - v_order.combo_list - v_order.rest_fixed) * v_order.discount_pct / 100) * 100 + v_order.extra_discount,
    'comboList',     v_order.combo_list,
    'comboPrice',    v_order.combo_list - v_order.combo_discount,
    'shippingCost',  v_order.shipping_cost,
    'shippingLabel', v_order.shipping_method_label,
    'pickup',        v_order.shipping_pickup,
    'tracking',      v_order.tracking,
    'total',         v_order.total,
    'transferInfo',  coalesce(v_info, ''),
    'receipt',       v_order.receipt_path <> '',
    'payment',       case when v_pay.id is null then null else jsonb_build_object(
                       'status',       v_pay.status,
                       'statusDetail', v_pay.status_detail,
                       'method',       v_pay.method,
                       'type',         v_pay.type,
                       'installments', v_pay.installments,
                       'ticketUrl',    v_pay.ticket_url) end,
    'items',         coalesce((select jsonb_agg(jsonb_build_object(
                       'name', i.name, 'variant', i.variant, 'image', i.image,
                       'size', i.size_label, 'qty', i.qty, 'unitPrice', i.unit_price) order by i.position)
                       from public.order_items i where i.order_id = v_order.id), '[]'::jsonb)
  );
end;
$$;

create or replace function public.gateway_order(p_key text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  perform public.require_gateway_key(p_key);
  select * into v_order from public.orders where code = p_code and origin = 'web';
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'code',          v_order.code,
    'status',        v_order.status,
    'paymentMethod', v_order.payment_method,
    'total',         v_order.total,
    'combo',         v_order.combo_total > 0,
    'name',          v_order.customer_name,
    'email',         v_order.customer_email,
    'phone',         v_order.customer_phone,
    'dni',           v_order.customer_dni,
    'items',         coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size_label, 'qty', i.qty) order by i.position)
                       from public.order_items i where i.order_id = v_order.id), '[]'::jsonb)
  );
end;
$$;
