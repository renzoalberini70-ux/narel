-- Superadmins: el dueño (admin común) no los ve, no toca roles ni las secciones reservadas.
-- Correr con: npm run db:test
begin;
select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a5', 'duenio@test.local'),
  ('00000000-0000-0000-0000-0000000000c5', 'super@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a5';
update public.profiles set role = 'admin', is_super = true where id = '00000000-0000-0000-0000-0000000000c5';

insert into public.return_requests (code, order_code, name, email, phone, dni, reason)
values ('ARR-TEST5', 'NRL-TEST', 'Cliente', 'cliente@test.local', '3420000000', '30000000', 'No me quedó');

-- ── dueño ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';

select ok(public.is_admin(), 'el dueño es admin');
select ok(not public.is_superadmin(), 'el dueño no es superadmin');
select is((select count(*)::int from public.profiles where is_super), 0, 'el dueño no ve ningún perfil superadmin');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000000c5'), 0, 'el dueño no encuentra al superadmin ni buscándolo por id');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000000a5'), 1, 'el dueño ve su propio perfil');

-- intentos de escalar: las actualizaciones no afectan ninguna fila
with u as (update public.profiles set is_super = true where id = '00000000-0000-0000-0000-0000000000a5' returning 1)
select is(count(*)::int, 0, 'el dueño no puede hacerse superadmin') from u;
with u as (update public.profiles set active = false where id = '00000000-0000-0000-0000-0000000000c5' returning 1)
select is(count(*)::int, 0, 'el dueño no puede desactivar a un superadmin') from u;

with u as (update public.store_settings set transfer_discount = 0.5 where id returning 1)
select is(count(*)::int, 0, 'el dueño no cambia la configuración') from u;
with u as (update public.promos set total = 1 returning 1)
select is(count(*)::int, 0, 'el dueño no cambia los combos') from u;
with u as (delete from public.studio_photos returning 1)
select is(count(*)::int, 0, 'el dueño no borra fotos del estudio') from u;
select throws_ok($$ insert into public.studio_photos (section, url) values ('estudio', '/x.jpg') $$, '42501', null, 'el dueño no agrega fotos del estudio');
select is((select count(*)::int from public.return_requests), 0, 'el dueño no ve arrepentimientos');
select throws_ok(
  $$ select public.admin_set_return_status((select id from public.return_requests limit 1), 'resuelto') $$,
  '42501', null, 'el dueño no cambia el estado de un arrepentimiento');

-- lo suyo sigue andando: lee la configuración privada y edita el catálogo
select ok((select transfer_info is not null from public.store_settings), 'el dueño lee los datos de transferencia');
with u as (update public.categories set name = name returning 1)
select ok(count(*) > 0, 'el dueño edita las categorías') from u;
reset role;

-- ── superadmin ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c5","role":"authenticated"}';

select ok(public.is_superadmin(), 'el superadmin es superadmin');
select ok((select count(*) from public.profiles) >= 2, 'el superadmin ve todos los perfiles');
with u as (update public.store_settings set new_days = new_days where id returning 1)
select is(count(*)::int, 1, 'el superadmin cambia la configuración') from u;
select ok((select count(*) from public.return_requests) > 0, 'el superadmin ve los arrepentimientos');
with u as (update public.promos set total = total returning 1)
select ok(count(*) > 0, 'el superadmin cambia los combos') from u;
reset role;

select * from finish();
rollback;
