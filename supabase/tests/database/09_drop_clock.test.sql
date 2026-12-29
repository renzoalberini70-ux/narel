-- Reloj del drop: lo edita el dueño y sobrevive a guardar los destacados.
-- Correr con: npm run db:test
begin;
select plan(6);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a9', 'duenio9@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a9';

set local role anon;
select throws_ok($$ select public.admin_save_drop_clock('{}') $$, '42501', null, 'anon no puede cambiar el reloj');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}';

select lives_ok($$ select public.admin_save_drop_clock('{"enabled": true, "title": " Drop en proceso ", "doneTitle": "Drop abierto", "endsAt": "2027-01-08T20:00:00-03:00", "photos": ["/images/x.jpg"]}') $$, 'el dueño guarda el reloj');
select is((select home_content -> 'clock' ->> 'title' from public.store_settings), 'Drop en proceso', 'guarda el título limpio');
select throws_ok($$ select public.admin_save_drop_clock('{"title": "a", "doneTitle": "b", "endsAt": "2027-01-08T20:00:00-03:00", "photos": ["javascript:alert(1)"]}') $$, 'P0001', 'Una foto del drop no es válida', 'rechaza una foto que no es un archivo');
select throws_ok($$ select public.admin_save_drop_clock('{"title": "a", "doneTitle": "b", "endsAt": "y"}') $$, 'P0001', 'La fecha del reloj no es válida', 'rechaza una fecha inválida');

select public.admin_save_home_highlights('{"drop": {"title": "Otro"}}');
select is((select home_content -> 'clock' ->> 'title' from public.store_settings), 'Drop en proceso', 'guardar los destacados no borra el reloj');

select * from finish();
rollback;
