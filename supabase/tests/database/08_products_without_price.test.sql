-- Prendas sin precio: se pueden crear solo ocultas (ej: desde una planilla), nunca visibles a $0.
-- Correr con: npm run db:test
begin;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a8', 'admin8@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a8';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a8","role":"authenticated"}';

select lives_ok($$ select public.admin_save_product('{"name":"Prenda Sin Precio Test","category":"buzos","price":0,"visible":false,"sizeGroups":[{"label":"Talle","sizes":["S"]}],"stock":{}}') $$,
  'se crea una prenda nueva sin precio si queda oculta');
select is((select active from public.products where name = 'Prenda Sin Precio Test'), false, 'queda oculta');
select throws_ok($$ select public.admin_save_product('{"name":"Prenda Visible Test","category":"buzos","price":0,"visible":true}') $$,
  'P0001', 'Falta el precio: sin precio la prenda solo se puede guardar oculta', 'no se puede guardar visible sin precio');
select throws_ok($$ update public.products set active = true where name = 'Prenda Sin Precio Test' $$,
  '23514', null, 'no se puede prender una prenda sin precio');

select * from finish();
rollback;
