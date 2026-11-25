-- Book del estudio / barbería: la tienda lee, solo el superadmin agrega, ordena o borra.
-- Correr con: npm run db:test
begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a4', 'admin-studio@test.local'),
  ('00000000-0000-0000-0000-0000000000b4', 'user-studio@test.local');
-- el book lo edita un superadmin (ver 05_superadmins)
update public.profiles set role = 'admin', is_super = true where id = '00000000-0000-0000-0000-0000000000a4';

-- ── visitante ──
set local role anon;
select ok((select count(*) from public.studio_photos where section = 'estudio') > 0, 'anon ve las fotos del estudio');
select ok((select count(*) from public.studio_photos where section = 'barberia') > 0, 'anon ve las fotos de la barbería');
select throws_ok($$ insert into public.studio_photos (section, url) values ('estudio', '/x.jpg') $$, '42501', null, 'anon no agrega fotos');
select throws_ok($$ delete from public.studio_photos $$, '42501', null, 'anon no borra fotos');
reset role;

-- ── usuario logueado sin permiso ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}';
select throws_ok($$ insert into public.studio_photos (section, url) values ('estudio', '/x.jpg') $$, '42501', null, 'un usuario común no agrega fotos');
reset role;

-- ── admin ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}';
select lives_ok($$ insert into public.studio_photos (section, url, position) values ('barberia', '/studio/test.jpg', 99) $$, 'el admin agrega fotos');
select throws_ok($$ insert into public.studio_photos (section, url) values ('otra', '/x.jpg') $$, '23514', null, 'la sección tiene que ser estudio o barberia');
with d as (delete from public.studio_photos where url = '/studio/test.jpg' returning 1) select is(count(*)::int, 1, 'el admin borra fotos') from d;

select * from finish();
rollback;
