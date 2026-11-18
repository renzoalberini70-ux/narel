-- Pedidos: create_order (tienda) y update_order_status (panel) con stock.
begin;
select plan(17);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

create temp table ids on commit drop as
select
  (select id from public.products where slug = 'baggy-jaque-mate')          as baggy,
  (select id from public.products where slug = 'conjunto-cross-jaque-mate') as conjunto,
  (select id from public.products where slug = 'zip-sx-gris')               as agotado;
create temp table result (k text primary key, v jsonb) on commit drop;
grant select on ids to anon, authenticated;
grant all on result to anon, authenticated;

-- ── la tienda (anon) crea un pedido ──
set local role anon;

insert into result
select 'o1', public.create_order(
  '{"name":"Juan Test","phone":"+54 9 342 555-1234","payment_method":"transfer","shipping_method":"via_cargo"}',
  jsonb_build_array(
    jsonb_build_object('product_id', (select baggy from ids), 'qty', 2, 'sizes', '{"Talle":"42"}'::jsonb),
    jsonb_build_object('product_id', (select conjunto from ids), 'qty', 1, 'sizes', '{"Campera":"L","Baggy":"42"}'::jsonb)
  ));

select matches((select v ->> 'code' from result where k = 'o1'), '^NRL-[0-9]{4,}$', 'el pedido tiene código NRL-0001…');
select is((select (v ->> 'subtotal_list')::numeric from result where k = 'o1'), 175000::numeric, 'subtotal de lista = 2×45000 + 85000');
select is((select (v ->> 'subtotal_transfer')::numeric from result where k = 'o1'), 140000::numeric, 'subtotal transferencia = 2×36000 + 68000');
select is((select (v ->> 'total')::numeric from result where k = 'o1'), 140000::numeric, 'paga por transferencia → total con descuento');
select is((select (v ->> 'free_shipping')::boolean from result where k = 'o1'), true, 'supera el envío gratis');
select is((select v -> 'items' -> 1 ->> 'size_label' from result where k = 'o1'), 'Campera L / Baggy 42', 'el conjunto guarda el talle de cada prenda');

select throws_ok($$ select public.create_order('{"name":"Juan","phone":"3425551234","payment_method":"card","shipping_method":"pickup"}',
                     jsonb_build_array(jsonb_build_object('product_id', (select conjunto from ids), 'qty', 1, 'sizes', '{"Campera":"L"}'::jsonb))) $$,
                 'P0001', 'Elegí el talle de Baggy (Conjunto Cross × Jaque Mate)', 'un conjunto exige el talle de cada prenda');
select throws_ok($$ select public.create_order('{"name":"Juan","phone":"3425551234","payment_method":"card","shipping_method":"pickup"}',
                     jsonb_build_array(jsonb_build_object('product_id', (select baggy from ids), 'qty', 11, 'sizes', '{"Talle":"42"}'::jsonb))) $$,
                 'P0001', 'La cantidad tiene que ser entre 1 y 10', 'no acepta más de 10 unidades');
select throws_ok($$ select public.create_order('{"name":"Juan","phone":"3425551234","payment_method":"card","shipping_method":"pickup"}',
                     jsonb_build_array(jsonb_build_object('product_id', (select baggy from ids), 'qty', 1, 'sizes', '{"Talle":"48"}'::jsonb))) $$,
                 'P0001', 'Baggy Jaque Mate talle 48 está agotado', 'no vende un talle sin stock');
select throws_ok($$ select public.create_order('{"name":"Juan","phone":"3425551234","payment_method":"card","shipping_method":"pickup"}',
                     jsonb_build_array(jsonb_build_object('product_id', (select agotado from ids), 'qty', 1, 'sizes', '{"Talle":"M"}'::jsonb))) $$,
                 'P0001', 'Campera Zip SX está agotado', 'no vende un producto marcado agotado');
select throws_ok($$ select public.create_order('{"name":"Juan","phone":"abc","payment_method":"card","shipping_method":"pickup"}',
                     jsonb_build_array(jsonb_build_object('product_id', (select baggy from ids), 'qty', 1, 'sizes', '{"Talle":"42"}'::jsonb))) $$,
                 'P0001', 'Ingresá un teléfono válido', 'valida el teléfono');

-- ── el panel (admin) confirma y cancela ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select is((select count(*) from public.orders)::int, 1, 'el admin ve el pedido (los fallidos no quedan guardados)');

select public.update_order_status((select (v ->> 'id')::uuid from result where k = 'o1'), 'confirmed');
-- baggy 42: 10 − 2 (sueltos) − 1 (del conjunto) = 7
select is((select v.stock from public.product_variants v join public.products p on p.id = v.product_id
           where p.slug = 'baggy-jaque-mate' and v.size = '42'), 7, 'confirmar descuenta stock, incluidas las prendas del conjunto');
select is((select v.stock from public.product_variants v join public.products p on p.id = v.product_id
           where p.slug = 'zip-cross-plk' and v.size = 'L'), 9, 'descuenta la campera del conjunto');

select throws_ok($$ select public.update_order_status((select (v ->> 'id')::uuid from result where k = 'o1'), 'pending') $$,
                 'P0001', 'No se puede pasar un pedido de confirmed a pending', 'no vuelve atrás de estado');

select public.update_order_status((select (v ->> 'id')::uuid from result where k = 'o1'), 'cancelled');
select is((select v.stock from public.product_variants v join public.products p on p.id = v.product_id
           where p.slug = 'baggy-jaque-mate' and v.size = '42'), 10, 'cancelar un confirmado devuelve el stock');
select is((select status::text from public.orders), 'cancelled', 'queda cancelado');

select * from finish();
rollback;
