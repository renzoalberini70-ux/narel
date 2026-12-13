-- Pedidos (modelo del panel): pedido web, pedido manual, estados y stock compartido de conjuntos.
begin;
select plan(34);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
-- método de prueba que solo llega a la zona 1 (para probar el rechazo por zona)
update public.store_settings set shipping_methods = shipping_methods || '[{"id": "solo-z1", "label": "Envío local de prueba", "price": 3500, "zones": [3500, null, null, null, null]}]'::jsonb where id;

create temp table ids on commit drop as
select
  (select id from public.products where slug = 'baggy-jaque-mate')          as baggy,
  (select id from public.products where slug = 'zip-cross-plk')             as campera,
  (select id from public.products where slug = 'conjunto-cross-jaque-mate') as conjunto;
create temp table result (k text primary key, v jsonb) on commit drop;
grant select on ids to anon, authenticated;
grant all on result to anon, authenticated;

create function pg_temp.stock(p_slug text, p_size text) returns integer language sql as $$
  select v.stock from public.product_variants v join public.products p on p.id = v.product_id
   where p.slug = p_slug and v.size = p_size;
$$;
grant execute on function pg_temp.stock(text, text) to anon, authenticated;

-- ── tienda (anon): carrito → WhatsApp ──
set local role anon;

select lives_ok($$ select public.create_web_order('WEBTEST2', jsonb_build_array(
    jsonb_build_object('productId', (select baggy from ids), 'size', '42', 'qty', 2),
    jsonb_build_object('productId', (select conjunto from ids), 'size', 'Campera L / Baggy 42', 'qty', 1))) $$,
  'la tienda registra el pedido web');
select is((public.create_web_order('WEBTEST2', '[]') ->> 'subtotal')::numeric, 175000::numeric, 'reintentar con el mismo código devuelve el mismo pedido');

-- checkout con datos del cliente
create temp table cust on commit drop as select
  '{"name":"Ana Paz","phone":"+54 9 342 555-0000","paymentMethod":"transferencia","shipping":{"methodId":"correo","address":"San Martín 123","city":"Buenos Aires","province":"CABA","zip":"C1425ABC"}}'::jsonb as c;
grant select on cust to anon;
insert into result select 'chk', public.create_web_order('WEBCHK22',
  jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)), (select c from cust));
-- 52000 − 20% = 41600, no llega a envío gratis → + 9500 de Correo a CABA (zona 3)
select is((select (v ->> 'total')::numeric from result where k = 'chk'), 51100::numeric, 'checkout: descuento por transferencia + envío según la zona del código postal');
select is((select v ->> 'shippingLabel' from result where k = 'chk'), 'Correo Argentino', 'checkout: devuelve el envío elegido');
insert into result select 'free', public.create_web_order('WEBFREE2',
  jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 3)), (select c from cust));
select is((select (v ->> 'shippingCost')::numeric from result where k = 'free'), 0::numeric, 'checkout: envío gratis si el total con descuento llega al mínimo');
select throws_ok($$ select public.create_web_order('WEBBAD22', jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)),
                     (select c - 'paymentMethod' from cust)) $$, 'P0001', 'Elegí cómo vas a pagar', 'checkout: exige el medio de pago');
select throws_ok($$ select public.create_web_order('WEBBAD23', jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)),
                     jsonb_set((select c from cust), '{shipping,address}', '""')) $$, 'P0001', 'Completá dirección, ciudad y provincia para el envío', 'checkout: exige la dirección si no retira');

-- envío por zona de código postal
insert into result select 'sf', public.create_web_order('WEBZON22', jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)),
  jsonb_set((select c from cust), '{shipping,zip}', '"3000"'));
select is((select (v ->> 'shippingCost')::numeric from result where k = 'sf'), 5000::numeric, 'checkout: Correo a Santa Fe capital cobra la zona 1');
select throws_ok($$ select public.create_web_order('WEBZON23', jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)),
                     jsonb_set((select c from cust), '{shipping,zip}', '"12"')) $$, 'P0001', 'Revisá el código postal: no lo reconocemos', 'checkout: exige un código postal válido');
select throws_ok($$ select public.create_web_order('WEBZON24', jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)),
                     jsonb_set((select c from cust), '{shipping,methodId}', '"solo-z1"')) $$, 'P0001', 'Envío local de prueba no llega a tu código postal: elegí otra forma de envío', 'checkout: un método que no llega a la zona se rechaza');
select ok((select bool_and(z1 <= z2) from (
  select (public.shipping_quote(a) -> 'methods' -> 0 ->> 'price')::numeric z1, (public.shipping_quote(b) -> 'methods' -> 0 ->> 'price')::numeric z2
    from (values ('2000', '1425'), ('1425', '5500'), ('5500', '8300'), ('3100', '4400')) v(a, b)) t), 'envío: más lejos nunca sale más barato');
select is(public.shipping_quote('9410') ->> 'province', 'Tierra del Fuego', 'envío: reconoce la provincia del código postal');
select throws_ok($$ select public.create_web_order('abc', '[]') $$, 'P0001', 'Código inválido', 'valida el código');
select throws_ok($$ select public.create_web_order('WEBTEST3', jsonb_build_array(
    jsonb_build_object('productId', (select conjunto from ids), 'size', 'Campera L', 'qty', 1))) $$,
  'P0001', 'Talle inválido en Conjunto Cross × Jaque Mate', 'un conjunto exige el talle de cada prenda');
select throws_ok($$ select public.create_web_order('WEBTEST4', jsonb_build_array(
    jsonb_build_object('productId', (select baggy from ids), 'size', '48', 'qty', 1))) $$,
  'P0001', 'Baggy Jaque Mate talle 48 está agotado', 'no registra un talle sin stock');
select throws_ok($$ select public.create_return('{"name":"Ana","email":"mal","phone":"1","dni":"1","orderCode":"X"}') $$,
  'P0001', 'Revisá el email.', 'el arrepentimiento valida el email');
select matches(public.create_return('{"name":"Ana","email":"ana@test.com","phone":"3425551234","dni":"30111222","orderCode":"#webtest2"}'),
  '^[A-Z2-9]{6}$', 'el arrepentimiento devuelve un código');
select throws_ok($$ select public.admin_save_order(null, '{}') $$, '42501', null, 'anon no carga pedidos del panel');

-- ── panel (admin) ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

insert into result select 'web', to_jsonb(o) from public.orders o where code = 'WEBTEST2';
select is((select v ->> 'status' from result where k = 'web'), 'esperando_pago', 'el pedido web queda esperando pago');
select is((select (v ->> 'subtotal')::numeric from result where k = 'web'), 175000::numeric, 'subtotal = 2 × 45000 + 85000');
select is((select count(*) from public.order_item_units u join public.order_items i on i.id = u.order_item_id
            where i.order_id = (select (v ->> 'id')::uuid from result where k = 'web'))::int, 3,
          'el conjunto guarda una unidad por prenda');

-- completar datos desde el chat: transferencia → descuento automático + envío
select lives_ok($$ select public.admin_save_order((select (v ->> 'id')::uuid from result where k = 'web'), jsonb_build_object(
    'origin', 'web', 'paymentMethod', 'transferencia',
    'customer', jsonb_build_object('name', 'Juan Test', 'phone', '3425551234', 'email', '', 'dni', ''),
    'shipping', jsonb_build_object('methodId', 'correo', 'address', 'Calle 1', 'city', 'Santa Fe', 'province', 'Santa Fe', 'zip', '3000', 'cost', 8500, 'tracking', ''),
    'items', jsonb_build_array(
      jsonb_build_object('productId', (select baggy from ids), 'size', '42', 'qty', 2, 'unitPrice', 45000),
      jsonb_build_object('productId', (select conjunto from ids), 'size', 'Campera L / Baggy 42', 'qty', 1, 'unitPrice', 85000)),
    'discountPct', null, 'extraDiscount', 1000, 'note', '', 'internalNote', 'cliente frecuente')) $$,
  'el admin completa el pedido');
-- 175000 − 35000 (20%) − 1000 + 8500
select is((select total from public.orders where code = 'WEBTEST2'), 147500::numeric, 'total = subtotal − 20% − descuento manual + envío');
select is((select shipping_method_label from public.orders where code = 'WEBTEST2'), 'Correo Argentino', 'toma el envío de la configuración');

-- pagado: descuenta, incluidas las prendas del conjunto (stock compartido)
select public.admin_set_order_status((select id from public.orders where code = 'WEBTEST2'), 'pagado');
select is(pg_temp.stock('baggy-jaque-mate', '42'), 7, 'pagado descuenta: 10 − 2 sueltos − 1 del conjunto');
select is(pg_temp.stock('zip-cross-plk', 'L'), 9, 'descuenta la campera del conjunto');

-- editar prendas de un pedido pagado mueve la diferencia
select public.admin_save_order((select id from public.orders where code = 'WEBTEST2'), jsonb_build_object(
    'origin', 'web', 'paymentMethod', 'transferencia',
    'customer', jsonb_build_object('name', 'Juan Test', 'phone', '3425551234'),
    'shipping', jsonb_build_object('methodId', 'correo', 'cost', 8500),
    'items', jsonb_build_array(jsonb_build_object('productId', (select baggy from ids), 'size', '42', 'qty', 1)),
    'discountPct', null, 'extraDiscount', 0));
select is(pg_temp.stock('baggy-jaque-mate', '42'), 9, 'al sacar prendas de un pedido pagado vuelve el stock');
select is(pg_temp.stock('zip-cross-plk', 'L'), 10, 'también el de la campera del conjunto que se sacó');

select public.admin_set_order_status((select id from public.orders where code = 'WEBTEST2'), 'despachado', 'AB123');
select is(pg_temp.stock('baggy-jaque-mate', '42'), 9, 'despachar no vuelve a descontar');
select public.admin_set_order_status((select id from public.orders where code = 'WEBTEST2'), 'cancelado');
select is(pg_temp.stock('baggy-jaque-mate', '42'), 10, 'cancelar devuelve el stock');
select ok((select count(*) from public.order_events e join public.orders o on o.id = e.order_id where o.code = 'WEBTEST2'
            and e.created_by = '00000000-0000-0000-0000-0000000000a1') > 0, 'el historial guarda quién hizo cada cambio');

-- pedido manual desde el panel, ya pagado
insert into result select 'manual', public.admin_save_order(null, jsonb_build_object(
    'origin', 'instagram', 'status', 'pagado', 'paymentMethod', 'efectivo',
    'customer', jsonb_build_object('name', 'Lu'), 'shipping', jsonb_build_object('methodId', 'retiro', 'cost', 999),
    'items', jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'M', 'qty', 1, 'unitPrice', 50000)),
    'discountPct', null, 'extraDiscount', 0));
select is((select total from public.orders where id = (select (v ->> 'id')::uuid from result where k = 'manual')), 40000::numeric,
          'pedido manual: precio a mano, 20% por efectivo y retiro sin costo');
select is(pg_temp.stock('zip-cross-plk', 'M'), 9, 'un pedido manual pagado descuenta stock al crearse');

-- borrar: solo cancelados
delete from public.orders where id = (select (v ->> 'id')::uuid from result where k = 'manual');
select is((select count(*) from public.orders where id = (select (v ->> 'id')::uuid from result where k = 'manual'))::int, 1,
          'un pedido que no está cancelado no se borra');

select * from finish();
rollback;
