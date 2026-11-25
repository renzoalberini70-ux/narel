-- Catálogo y permisos: qué ve y qué puede tocar cada rol.
-- Correr con: npm run db:test   (necesita el seed cargado: npm run db:reset)
begin;
select plan(19);

-- usuarios de prueba (el trigger les crea el perfil con rol 'user')
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'user@test.local');
-- superadmin: es el único que puede tocar perfiles (ver 05_superadmins)
update public.profiles set role = 'admin', is_super = true where id = '00000000-0000-0000-0000-0000000000a1';
-- que el admin de prueba sea el único (puede haber otros creados con db:admin)
update public.profiles set role = 'user' where role = 'admin' and id <> '00000000-0000-0000-0000-0000000000a1';

-- un producto oculto
update public.products set active = false where slug = 'baggy-smoke';

-- ── visitante ──
set local role anon;

select is((select count(*) from public.products)::int, 11, 'anon ve solo los productos activos');
select is((select count(*) from public.products where slug = 'baggy-smoke')::int, 0, 'anon no ve el producto oculto');
select is((select count(*) from public.product_variants v join public.products p on p.id = v.product_id where p.slug = 'baggy-smoke')::int,
          0, 'anon no ve los talles del producto oculto');
select is((select count(*) from public.store_settings)::int, 1, 'anon lee la configuración');
select throws_ok($$ select * from public.orders $$, '42501', null, 'anon no tiene acceso a pedidos');
select throws_ok($$ select cost from public.products $$, '42501', null, 'anon no ve el costo de los productos');
select throws_ok($$ select transfer_info from public.store_settings $$, '42501', null, 'anon no ve el alias / CBU');
select throws_ok($$ select * from public.return_requests $$, '42501', null, 'anon no ve arrepentimientos');
select throws_ok($$ insert into public.categories (slug, name) values ('x', 'X') $$, '42501', null, 'anon no da de alta categorías');
select throws_ok($$ update public.store_settings set transfer_discount = 0.9 $$, '42501', null, 'anon no edita la configuración');
select throws_ok($$ select public.admin_set_order_status(gen_random_uuid(), 'pagado') $$, '42501', null, 'anon no cambia estados de pedidos');

-- ── usuario sin rol ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

select is((select public.is_admin()), false, 'un user no es admin');
update public.products set price = 1 where slug = 'baggy-savaige';
select is((select price from public.products where slug = 'baggy-savaige'), 45000::numeric, 'un user no puede cambiar precios (RLS lo filtra)');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000b1';
select is((select role::text from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 'user', 'un user no se puede dar rol admin');

-- ── admin ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select is((select count(*) from public.products)::int, 12, 'el admin ve también los ocultos');
update public.products set price = 47000 where slug = 'baggy-savaige';
select is((select price from public.products where slug = 'baggy-savaige'), 47000::numeric, 'el admin cambia precios');
select lives_ok($$ insert into public.categories (slug, name, position) values ('remeras', 'Remeras', 8) $$, 'el admin da de alta categorías');
select throws_ok($$ update public.orders set total = 1 $$, '42501', null, 'ni el admin edita montos de pedidos a mano');
select throws_ok($$ update public.profiles set role = 'user' where id = '00000000-0000-0000-0000-0000000000a1' $$,
                 'P0001', 'Tiene que quedar al menos un admin activo', 'no se puede sacar el último admin');

select * from finish();
rollback;
