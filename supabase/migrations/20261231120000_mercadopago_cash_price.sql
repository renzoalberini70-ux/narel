-- Mercado Pago (dinero en cuenta / transferencia) al mismo precio que la transferencia bancaria, y sin seña.
--
-- Cada pedido guarda con qué reglas se hizo y no las cambia nunca:
--   1 = las de antes: Mercado Pago a precio de lista, y seña con retiro + transferencia.
--   2 = Mercado Pago con el % OFF y los precios promocionales, y siempre se paga el total.
-- Los pedidos que ya existen quedan en 1: no cambia su total ni su medio de pago.
-- La web nueva manda "rules": 2. Mientras siga publicada la anterior (o quede una pestaña vieja abierta)
-- los pedidos entran en 1, con el mismo precio que vio el cliente: esta migración sola no cambia nada.

alter table public.orders add column price_rules smallint not null default 1 check (price_rules in (1, 2));
comment on column public.orders.price_rules is '1 = Mercado Pago a precio de lista (pedidos viejos) · 2 = Mercado Pago al precio de transferencia.';

-- Con qué precio se cobra cada medio de pago (en el sitio: priceKind, lib/combos.ts).
create function public.order_price_kind(p_method public.payment_method, p_rules smallint)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_method::text in ('credito', 'tarjeta') or (p_method::text = 'mercadopago' and p_rules = 1) then 'credit'
    when p_method::text = 'debito' then 'debit'
    else 'cash' end;
$$;
revoke execute on function public.order_price_kind(public.payment_method, smallint) from public, anon, authenticated;

-- ── funciones que ya existían: solo cambia el precio de Mercado Pago según las reglas del pedido ──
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
               case when public.order_price_kind(x.payment_method, x.price_rules) = 'credit' then x.combo_credit
                    when public.order_price_kind(x.payment_method, x.price_rules) = 'debit' then x.combo_debit
                    else x.combo_total end,
               x.combo_list - round(x.combo_list * x.discount_pct / 100) * 100) else x.combo_list end as combo,
             case when public.order_price_kind(x.payment_method, x.price_rules) = 'credit' then x.fixed_credit
                  when public.order_price_kind(x.payment_method, x.price_rules) = 'debit' then x.fixed_debit
                  else x.fixed_cash end as fixed
        from public.orders x,
             lateral (select coalesce(sum(unit_price * qty), 0) as subtotal from public.order_items where order_id = p_order_id) t
       where x.id = p_order_id
    ) c
   where o.id = p_order_id;
$$;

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
  v_rules    smallint;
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

  -- un pedido que ya existe conserva siempre las reglas con que se hizo
  if p_id is null then
    v_rules := case when p ->> 'rules' = '2' then 2 else 1 end;
  else
    select price_rules into v_rules from public.orders where id = p_id;
  end if;

  if p ? 'discountPct' and jsonb_typeof(p -> 'discountPct') = 'number' then
    v_pct := least(0.9, greatest(0, (p ->> 'discountPct')::numeric));
  else
    v_pct := case when public.order_price_kind(v_payment, v_rules) = 'cash' and v_payment <> 'a_definir' then v_settings.transfer_discount else 0 end;
  end if;

  if p_id is null then
    loop
      v_code := public.random_code(8);
      exit when not exists (select 1 from public.orders where code = v_code);
    end loop;
    insert into public.orders (code, origin, price_rules) values (v_code, v_origin, v_rules) returning * into v_order;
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
         discount_pct   = case when p_method <> 'a_definir' and public.order_price_kind(p_method, price_rules) = 'cash'
                               then (select transfer_discount from public.store_settings where id) else 0 end
   where id = p_id;
  if not found then
    raise exception 'El pedido no existe';
  end if;
  perform public.order_recalc(p_id);
  perform public.order_log(p_id, 'Medio de pago: ' || p_method);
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
  v_rules    smallint := case when p_customer ->> 'rules' = '2' then 2 else 1 end;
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
    if (select count(*) from public.orders where origin = 'web' and created_at > now() - interval '10 minutes') >= 1500 then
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

    insert into public.orders (code, origin, price_rules) values (p_code, 'web', v_rules) returning id into v_id;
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
        discount_pct          = case when public.order_price_kind(v_payment, v_rules) = 'cash' then v_settings.transfer_discount else 0 end,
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
    'rules',         v_order.price_rules,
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
    'rules',         v_order.price_rules,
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
