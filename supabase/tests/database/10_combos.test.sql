-- Combos 2x1: precio según el medio de pago y fotos editables por el dueño.
-- Correr con: npm run db:test
begin;
select plan(7);

select is(public.combo_price(17999, 'transferencia'), 17999::numeric, 'transferencia: precio promocional');
select is(public.combo_price(17999, 'efectivo'), 17999::numeric, 'efectivo: precio promocional');
select is(public.combo_price(17999, 'tarjeta'), 24479::numeric, 'crédito: precio de lista');
select is(public.combo_price(17999, 'debito'), 19799::numeric, 'débito: precio de lista');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b0', 'duenio10@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000b0';
insert into public.promos (slug, qty, title, total) values ('combo-test', 2, 'Test', 1000);

set local role anon;
select throws_ok($$ select public.admin_save_promo_photos('combo-test', array['/a.jpg'], '50% 50%') $$, '42501', null, 'anon no puede cambiar las fotos');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b0","role":"authenticated"}';
select lives_ok($$ select public.admin_save_promo_photos('combo-test', array['/a.jpg', '/b.jpg'], '50% 50%') $$, 'el dueño cambia las fotos');
select is((select image_url || gallery[1] from public.promos where slug = 'combo-test'), '/a.jpg/b.jpg', 'la primera es la portada');

select * from finish();
rollback;
