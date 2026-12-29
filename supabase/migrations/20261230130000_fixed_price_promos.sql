-- ─────────────────────────────────────────────────────────────
-- Boxy Promo: prendas de precio promocional fijo, combo 2x y precio de lista con tarjeta.
--
-- promos.fixed_price       el precio de sus prendas ya es el promocional de efectivo / transferencia:
--                          no llevan el % OFF, ni sueltas ni en combo (tampoco con el combo oculto).
-- promos.credit_surcharge  precio de lista = promocional + este recargo (crédito y Mercado Pago).
-- promos.debit_surcharge   ídem con débito.
-- El recargo se redondea al peso por cada combo y por cada unidad suelta.
-- En los combos comunes (sin fixed_price) el recargo es solo sobre el combo: sus prendas sueltas siguen como siempre.
-- Misma cuenta en el sitio: lib/combos.ts (npm test compara las dos).
--
-- Correr después de 20261230120000_credit_payment.sql y ANTES de publicar el sitio nuevo.
-- El sitio anterior sigue funcionando con esta base.
-- ─────────────────────────────────────────────────────────────

alter table public.promos
  add column fixed_price      boolean      not null default false,
  add column credit_surcharge numeric(4,3) not null default 0 check (credit_surcharge between 0 and 2),
  add column debit_surcharge  numeric(4,3) not null default 0 check (debit_surcharge between 0 and 2);
comment on column public.promos.fixed_price      is 'Precio fijo: products.price de sus prendas es el promocional y no lleva el % OFF por transferencia.';
comment on column public.promos.credit_surcharge is 'Precio de lista con crédito / Mercado Pago = promocional + este recargo (0.36 = 36%). No se muestra en la tienda.';
comment on column public.promos.debit_surcharge  is 'Precio de lista con débito = promocional + este recargo (0.10 = 10%). No se muestra en la tienda.';
comment on column public.promos.no_transfer_discount is 'EN DESUSO: la reemplaza fixed_price. Se deja para poder volver a la versión anterior del sitio.';

-- los combos que ya existen conservan el precio de tarjeta que tenían (antes estaba escrito en combo_price)
update public.promos set fixed_price = no_transfer_discount, credit_surcharge = 0.36, debit_surcharge = 0.10;

-- la tienda necesita saber que una prenda es de precio fijo aunque su combo esté oculto (si no, mostraría el % OFF)
drop policy "Catálogo: ver promos activas" on public.promos;
create policy "Catálogo: ver promos activas" on public.promos
  for select to anon, authenticated
  using (active or fixed_price or (select public.is_admin()));

-- ── pedidos: precios congelados por medio de pago ───────────
-- combo_* = combos comunes · fixed_* = prendas de precio fijo (sueltas y en combo). Así, al cambiar el medio de pago
-- de un pedido ya hecho, sale el total correcto aunque después cambien los combos.
alter table public.orders
  add column combo_credit numeric(12,2) not null default 0 check (combo_credit >= 0),
  add column combo_debit  numeric(12,2) not null default 0 check (combo_debit >= 0),
  add column fixed_list   numeric(12,2) not null default 0 check (fixed_list >= 0),
  add column fixed_cash   numeric(12,2) not null default 0 check (fixed_cash >= 0),
  add column fixed_credit numeric(12,2) not null default 0 check (fixed_credit >= 0),
  add column fixed_debit  numeric(12,2) not null default 0 check (fixed_debit >= 0),
  add column fixed_charge numeric(12,2) not null default 0 check (fixed_charge >= 0);
comment on column public.orders.fixed_list   is 'Suma de las prendas de precio fijo a su precio unitario.';
comment on column public.orders.fixed_cash   is 'Lo que se cobra por ellas en efectivo / transferencia, con sus combos.';
comment on column public.orders.fixed_credit is 'Ídem a precio de lista de crédito.';
comment on column public.orders.fixed_debit  is 'Ídem a precio de lista de débito.';
comment on column public.orders.fixed_charge is 'Lo que se cobra por ellas con el medio de pago del pedido. Lo calcula order_recalc.';

-- pedidos hechos con la versión anterior: conservan los precios con que se hicieron
update public.orders set
  combo_credit = round(combo_total * 1.36),
  combo_debit  = round(combo_total * 1.10);
update public.orders set
  fixed_list   = combo_fixed + rest_fixed,
  fixed_cash   = rest_fixed + least(combo_total, combo_list),
  fixed_credit = rest_fixed + least(combo_credit, combo_list),
  fixed_debit  = rest_fixed + least(combo_debit, combo_list),
  fixed_charge = rest_fixed + combo_list - combo_discount,
  combo_list = 0, combo_total = 0, combo_credit = 0, combo_debit = 0, combo_discount = 0
where combo_fixed + rest_fixed > 0 and combo_fixed = combo_list;
alter table public.orders drop column combo_fixed, drop column rest_fixed;

drop function public.combo_price(numeric, text);
drop function public.order_apply_combos(uuid, boolean);

-- Arma los combos completos con las prendas del pedido (empezando por las más caras) y guarda sus precios.
-- Con el combo oculto o el Sector 2x1 apagado no se arma ninguno, pero las prendas de precio fijo lo siguen siendo.
create or replace function public.order_apply_combos(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_on boolean := coalesce((select (home_sections ->> 'promos')::boolean from public.store_settings where id), true);
  r    record;
begin
  select
    coalesce(sum(g.list_in)                          filter (where not g.fixed), 0) as combo_list,
    coalesce(sum(g.sets * g.total)                   filter (where not g.fixed), 0) as combo_total,
    coalesce(sum(g.sets * round(g.total * (1 + g.c))) filter (where not g.fixed), 0) as combo_credit,
    coalesce(sum(g.sets * round(g.total * (1 + g.d))) filter (where not g.fixed), 0) as combo_debit,
    coalesce(sum(g.list_all)                         filter (where g.fixed), 0) as fixed_list,
    -- el combo nunca sale más caro que sus prendas sueltas
    coalesce(sum(g.list_all - g.list_in     + least(g.sets * g.total, g.list_in))                             filter (where g.fixed), 0) as fixed_cash,
    coalesce(sum(g.credit_all - g.credit_in + least(g.sets * round(g.total * (1 + g.c)), g.credit_in)) filter (where g.fixed), 0) as fixed_credit,
    coalesce(sum(g.debit_all - g.debit_in   + least(g.sets * round(g.total * (1 + g.d)), g.debit_in))  filter (where g.fixed), 0) as fixed_debit
  into r
  from (
    select u.fixed, u.total, u.c, u.d, u.sets,
           sum(u.price)                                                                    as list_all,
           sum(round(u.price * (1 + u.c)))                                                 as credit_all,
           sum(round(u.price * (1 + u.d)))                                                 as debit_all,
           coalesce(sum(u.price)                    filter (where u.rn <= u.sets * u.need), 0) as list_in,
           coalesce(sum(round(u.price * (1 + u.c))) filter (where u.rn <= u.sets * u.need), 0) as credit_in,
           coalesce(sum(round(u.price * (1 + u.d))) filter (where u.rn <= u.sets * u.need), 0) as debit_in
      from (
        select pr.id as promo_id, pr.fixed_price as fixed, pr.total, pr.credit_surcharge as c, pr.debit_surcharge as d,
               pr.qty as need, i.unit_price as price,
               row_number() over (partition by pr.id order by i.unit_price desc, i.position) as rn,
               case when v_on and pr.active then count(*) over (partition by pr.id) / pr.qty else 0 end as sets
          from public.order_items i
          join public.products p on p.id = i.product_id
          join public.promos pr  on pr.id = p.promo_id
         cross join lateral generate_series(1, i.qty)
         where i.order_id = p_order_id
      ) u
     group by u.promo_id, u.fixed, u.total, u.c, u.d, u.sets
  ) g;

  update public.orders set
    combo_list = r.combo_list, combo_total = r.combo_total, combo_credit = r.combo_credit, combo_debit = r.combo_debit,
    fixed_list = r.fixed_list, fixed_cash = r.fixed_cash, fixed_credit = r.fixed_credit, fixed_debit = r.fixed_debit
  where id = p_order_id;
end;
$$;
revoke execute on function public.order_apply_combos(uuid) from public, anon, authenticated;

-- Total del pedido según el medio de pago. discount_pct solo se aplica a las prendas comunes.
create or replace function public.order_recalc(p_order_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders o
     set subtotal       = c.subtotal,
         combo_discount = o.combo_list - c.combo,
         fixed_charge   = c.fixed,
         total          = greatest(0, c.normal - round(c.normal * o.discount_pct / 100) * 100 + c.combo + c.fixed - o.extra_discount + o.shipping_cost)
    from (
      select t.subtotal,
             t.subtotal - x.combo_list - x.fixed_list as normal,
             -- el combo común nunca sale más caro que sus prendas sueltas con este medio de pago
             case when x.combo_total > 0 then least(
               case when x.payment_method::text in ('credito', 'tarjeta', 'mercadopago') then x.combo_credit
                    when x.payment_method::text = 'debito' then x.combo_debit
                    else x.combo_total end,
               x.combo_list - round(x.combo_list * x.discount_pct / 100) * 100) else x.combo_list end as combo,
             case when x.payment_method::text in ('credito', 'tarjeta', 'mercadopago') then x.fixed_credit
                  when x.payment_method::text = 'debito' then x.fixed_debit
                  else x.fixed_cash end as fixed
        from public.orders x,
             lateral (select coalesce(sum(unit_price * qty), 0) as subtotal from public.order_items where order_id = p_order_id) t
       where x.id = p_order_id
    ) c
   where o.id = p_order_id;
$$;

-- ── funciones que ya existían: medio 'credito' y prendas de precio fijo ──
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
  v_payment := case when p ->> 'paymentMethod' in ('a_definir', 'transferencia', 'efectivo', 'mercadopago', 'tarjeta', 'credito', 'debito')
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
  -- pedido nuevo o prendas distintas: se arman los combos. Si no cambiaron, quedan los precios con que se hizo.
  if p_id is null or v_changed then
    perform public.order_apply_combos(v_order.id);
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
      if p_customer ->> 'paymentMethod' not in ('transferencia', 'efectivo', 'mercadopago', 'tarjeta', 'credito', 'debito') or p_customer ->> 'paymentMethod' is null then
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
    'discount',       round((v_order.subtotal - v_order.combo_list - v_order.fixed_list) * v_order.discount_pct / 100) * 100,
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
    'discount',      round((v_order.subtotal - v_order.combo_list - v_order.fixed_list) * v_order.discount_pct / 100) * 100 + v_order.extra_discount,
    'comboList',     v_order.combo_list + v_order.fixed_list,
    'comboPrice',    v_order.combo_list - v_order.combo_discount + v_order.fixed_charge,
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
    'combo',         v_order.combo_total > 0 or v_order.fixed_list > 0,
    'name',          v_order.customer_name,
    'email',         v_order.customer_email,
    'phone',         v_order.customer_phone,
    'dni',           v_order.customer_dni,
    'items',         coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size_label, 'qty', i.qty) order by i.position)
                       from public.order_items i where i.order_id = v_order.id), '[]'::jsonb)
  );
end;
$$;

-- ── datos ───────────────────────────────────────────────────
update public.promos
   set qty = 2, total = 29999, fixed_price = true, no_transfer_discount = true, credit_surcharge = 0.36, debit_surcharge = 0.10
 where slug = 'boxys';

-- el combo "2 Boxy" a $17.999 se oculta (no se borra)
update public.promos set active = false where slug <> 'boxys' and title ilike 'boxy%' and total = 17999;

-- cinta de anuncios
update public.store_settings
   set announcements = (select array_agg(regexp_replace(a, '^\s*2\s+boxys?\s+x\s+\$\s*26\.000\s*$', '2 Boxys x $29.999', 'i') order by n)
                          from unnest(announcements) with ordinality t(a, n))
 where exists (select 1 from unnest(announcements) a where a ~* '^\s*2\s+boxys?\s+x\s+\$\s*26\.000\s*$');
