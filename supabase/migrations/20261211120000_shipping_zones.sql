-- ─────────────────────────────────────────────────────────────
-- NAREL — Envíos por zona de código postal
--
-- El precio del envío depende de la distancia por ruta desde el local (Santa Fe capital) al código postal:
--   zona 1  Santa Fe capital y alrededores (≈ hasta 50 km)
--   zona 2  Región: resto de Santa Fe, Entre Ríos, Córdoba capital, norte de Buenos Aires (≈ hasta 450 km)
--   zona 3  Centro: CABA, GBA, oeste de Buenos Aires, Corrientes, Chaco, Santiago del Estero (≈ hasta 700 km)
--   zona 4  Lejana: NOA, Cuyo, Misiones, Formosa, La Pampa, sur de Buenos Aires (≈ hasta 1.200 km)
--   zona 5  Patagonia (más de 1.200 km)
-- Cuanto más lejos, zona más alta: un destino más lejano nunca cae en una zona más barata.
--
-- Cada método de store_settings.shipping_methods puede tener "zones": [precio z1, …, precio z5]
-- (null = no llega a esa zona). La tienda cotiza con shipping_quote(cp) y create_web_order cobra lo mismo.
-- Los métodos sin "zones" siguen con su "price" fijo.
-- ─────────────────────────────────────────────────────────────

create table public.shipping_postal_ranges (
  cp_from  integer primary key check (cp_from between 1000 and 9999),
  cp_to    integer not null check (cp_to between cp_from and 9999),
  zone     smallint not null check (zone between 1 and 5),
  province text not null
);
comment on table public.shipping_postal_ranges is 'Código postal argentino (4 dígitos) → zona de envío desde Santa Fe capital y provincia.';
alter table public.shipping_postal_ranges enable row level security;
revoke all on public.shipping_postal_ranges from anon, authenticated;

insert into public.shipping_postal_ranges (cp_from, cp_to, zone, province) values
  -- CABA y Gran Buenos Aires
  (1000, 1499, 3, 'Ciudad de Buenos Aires'),
  (1500, 1999, 3, 'Buenos Aires'),
  -- Rosario, sur y centro-oeste de Santa Fe (Rafaela, Sunchales)
  (2000, 2399, 2, 'Santa Fe'),
  -- este de Córdoba (San Francisco, Marcos Juárez) y sur de Santa Fe (Venado Tuerto)
  (2400, 2499, 2, 'Córdoba'),
  (2500, 2699, 2, 'Santa Fe'),
  -- norte de Buenos Aires (Pergamino, San Nicolás, Zárate) y sur de Entre Ríos (Gualeguaychú)
  (2700, 2799, 2, 'Buenos Aires'),
  (2800, 2899, 2, 'Entre Ríos / Buenos Aires'),
  (2900, 2999, 2, 'Buenos Aires'),
  -- Santa Fe capital y alrededores (Santo Tomé, Sauce Viejo, Recreo, Monte Vera, San Carlos)
  (3000, 3019, 1, 'Santa Fe'),
  -- centro y norte de Santa Fe (Esperanza, San Justo…)
  (3020, 3099, 2, 'Santa Fe'),
  -- Entre Ríos (Paraná, Concordia)
  (3100, 3299, 2, 'Entre Ríos'),
  (3300, 3399, 4, 'Misiones'),
  (3400, 3499, 3, 'Corrientes'),
  -- Chaco (Resistencia)
  (3500, 3549, 3, 'Chaco'),
  -- norte de Santa Fe (Vera, Reconquista, Avellaneda)
  (3550, 3599, 2, 'Santa Fe'),
  (3600, 3699, 4, 'Formosa'),
  -- interior de Chaco (Sáenz Peña) y este de Santiago del Estero (Quimilí, Añatuya)
  (3700, 3739, 4, 'Chaco'),
  (3740, 3799, 3, 'Santiago del Estero'),
  (3800, 3999, 4, 'Chaco'),
  -- NOA
  (4000, 4199, 4, 'Tucumán'),
  (4200, 4399, 3, 'Santiago del Estero'),
  (4400, 4599, 4, 'Salta'),
  (4600, 4699, 4, 'Jujuy'),
  (4700, 4999, 4, 'Catamarca'),
  -- Córdoba capital, sierras y norte
  (5000, 5299, 2, 'Córdoba'),
  -- La Rioja y Cuyo
  (5300, 5399, 4, 'La Rioja'),
  (5400, 5499, 4, 'San Juan'),
  (5500, 5699, 4, 'Mendoza'),
  (5700, 5799, 4, 'San Luis'),
  -- sur de Córdoba (Río Cuarto) y Villa María
  (5800, 5899, 3, 'Córdoba'),
  (5900, 5999, 2, 'Córdoba'),
  -- oeste de Buenos Aires (Junín, Trenque Lauquen, Bragado) y La Pampa
  (6000, 6299, 3, 'Buenos Aires'),
  (6300, 6399, 4, 'La Pampa'),
  (6400, 6999, 3, 'Buenos Aires'),
  -- centro y sur de Buenos Aires (Tandil, Mar del Plata, Olavarría, Necochea, Bahía Blanca)
  (7000, 8199, 4, 'Buenos Aires'),
  (8200, 8299, 4, 'La Pampa'),
  -- Patagonia
  (8300, 8399, 5, 'Neuquén / Río Negro'),
  (8400, 8599, 5, 'Río Negro'),
  (8600, 8999, 5, 'Río Negro / Neuquén'),
  (9000, 9299, 5, 'Chubut'),
  (9300, 9409, 5, 'Santa Cruz'),
  (9410, 9439, 5, 'Tierra del Fuego'),
  (9440, 9999, 5, 'Santa Cruz');

-- shipping_zone(p_zip) — "3000", "S3000", "S3000ABC" → código, zona y provincia (sin filas si no es válido).
create or replace function public.shipping_zone(p_zip text)
returns table (zip integer, zone smallint, province text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.n, r.zone, r.province
    from (select substring(upper(btrim(coalesce(p_zip, ''))) from '^[A-Z]?\s*([1-9][0-9]{3})\s*(?:[A-Z]{3})?$')::integer as n) c
    join public.shipping_postal_ranges r on c.n between r.cp_from and r.cp_to
   limit 1;
$$;

-- shipping_quote(p_zip) — calculador de envío de la tienda (producto y checkout).
-- Devuelve la zona, la provincia y los métodos que llegan a ese código postal, con su precio.
create or replace function public.shipping_quote(p_zip text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zone     record;
  v_settings public.store_settings;
begin
  select * into v_zone from public.shipping_zone(p_zip);
  if v_zone.zone is null then
    return jsonb_build_object('ok', false);
  end if;
  select * into v_settings from public.store_settings where id;
  return jsonb_build_object(
    'ok', true,
    'zip', v_zone.zip,
    'zone', v_zone.zone,
    'province', v_zone.province,
    'freeShippingFrom', v_settings.free_shipping_from,
    'methods', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.m ->> 'id', 'label', e.m ->> 'label', 'price', p.price) order by e.ord)
        from jsonb_array_elements(v_settings.shipping_methods) with ordinality as e(m, ord)
        cross join lateral (
          select case
                   when jsonb_typeof(e.m -> 'zones') = 'array' then
                     case when jsonb_typeof(e.m -> 'zones' -> (v_zone.zone - 1)) = 'number'
                          then (e.m -> 'zones' ->> (v_zone.zone - 1))::numeric end
                   else coalesce((e.m ->> 'price')::numeric, 0)
                 end as price
        ) p
       where not coalesce((e.m ->> 'pickup')::boolean, false) and p.price is not null
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.shipping_zone(text)  from public;
grant  execute on function public.shipping_zone(text)  to anon, authenticated;
revoke execute on function public.shipping_quote(text) from public;
grant  execute on function public.shipping_quote(text) to anon, authenticated;

-- ── pedidos web: el envío se cobra según la zona del código postal ──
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
      perform public.order_recalc(v_id);
      -- envío: precio del método, gratis si el total con descuento llega al mínimo
      update public.orders o set shipping_cost =
        case when v_pickup then 0
             when o.subtotal - round(o.subtotal * o.discount_pct / 100) * 100 >= v_settings.free_shipping_from then 0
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
    'discount',       round(v_order.subtotal * v_order.discount_pct / 100) * 100,
    'shippingCost',   v_order.shipping_cost,
    'freeShipping',   v_order.shipping_method_id <> '' and not v_order.shipping_pickup and v_order.shipping_cost = 0,
    'total',          v_order.total,
    'paymentMethod',  v_order.payment_method,
    'shippingLabel',  v_order.shipping_method_label
  );
end;
$$;

-- ── métodos de envío con precio por zona (z1 … z5; null = no llega) ──
-- Precios iniciales de referencia: se ajustan desde el panel → Ajustes → Envíos.
update public.store_settings set shipping_methods = '[
  {"id": "moto",     "label": "Moto (Santa Fe capital y alrededores)", "price": 3500,  "zones": [3500, null, null, null, null]},
  {"id": "correo",   "label": "Correo Argentino",                      "price": 9500,  "zones": [5000, 7500, 9500, 12000, 15000]},
  {"id": "andreani", "label": "Andreani",                              "price": 10500, "zones": [5500, 8000, 10500, 13000, 16500]},
  {"id": "viacargo", "label": "Vía Cargo",                             "price": 10000, "zones": [5500, 7500, 10000, 12500, 16000]},
  {"id": "retiro",   "label": "Retiro en local",                       "price": 0,     "pickup": true}
]'::jsonb
where id;
