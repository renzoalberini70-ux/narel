-- Destacados de la home y el interruptor del Sector 2x1: los edita el dueño (no solo el superadmin).
-- Correr con: npm run db:test
begin;
select plan(14);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a7', 'duenio7@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a7';

create temp table ids on commit drop as
select (select id from public.products where slug = 'conjunto-cross-jaque-mate') as conjunto,
       (select id from public.products where slug = 'zip-pink-dark-moon')        as drop_id;
grant select on ids to anon, authenticated;

-- ── tienda (anon): no puede tocar nada ──
set local role anon;
select throws_ok($$ select public.admin_set_promos_enabled(false) $$, '42501', null, 'anon no puede apagar el 2x1');
select throws_ok($$ select public.admin_save_home_highlights('{}') $$, '42501', null, 'anon no puede cambiar los destacados');
select ok((select home_content is not null from public.store_settings), 'la tienda puede leer los textos de los destacados');
reset role;

-- ── dueño ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated"}';

select lives_ok($$ select public.admin_set_promos_enabled(false) $$, 'el dueño apaga el Sector 2x1');
select is((select home_sections ->> 'promos' from public.store_settings), 'false', 'queda apagado');
select ok((select (home_sections ->> 'catalog')::boolean from public.store_settings), 'no toca las otras secciones');

select lives_ok(format($$ select public.admin_save_home_highlights(%L) $$, jsonb_build_object(
  'videoDrop', true, 'videoDropId', (select drop_id from ids), 'featuredSet', false, 'featuredSetId', (select conjunto from ids),
  'drop', jsonb_build_object('eyebrow', '  Nueva campaña  ', 'title', ''),
  'set',  jsonb_build_object('title', 'Combo invierno', 'image', '/images/x.jpg'))), 'el dueño guarda los destacados');
select is((select home_content from public.store_settings),
  '{"drop": {"eyebrow": "Nueva campaña"}, "set": {"title": "Combo invierno", "image": "/images/x.jpg"}}'::jsonb,
  'guarda los textos limpios y descarta los vacíos');
select is((select home_sections ->> 'featuredSet' from public.store_settings), 'false', 'apaga la sección del conjunto');
select throws_ok($$ select public.admin_save_home_highlights('{"set": {"image": "javascript:alert(1)"}}') $$, 'P0001', 'La foto del conjunto no es válida', 'rechaza una foto que no es un archivo');
select throws_ok($$ select public.admin_save_home_highlights('{"videoDropId": "00000000-0000-0000-0000-000000000000"}') $$, 'P0001', 'El producto del drop no existe', 'rechaza un producto que no existe');

select lives_ok($$ select public.admin_save_home_highlights('{"drop": {"media": [{"type": "video", "url": "/v/a.mp4"}, {"type": "image", "url": "/i/b.jpg"}]}}') $$, 'guarda hasta 2 fotos o videos del drop');
select is((select home_content -> 'drop' -> 'media' -> 0 ->> 'url' from public.store_settings), '/v/a.mp4', 'respeta el orden (el primero es el principal)');
select throws_ok($$ select public.admin_save_home_highlights('{"drop": {"media": [{"type": "video", "url": "/a"}, {"type": "video", "url": "/b"}, {"type": "image", "url": "/c"}]}}') $$, 'P0001', 'El drop lleva como máximo 2 fotos o videos', 'no deja más de 2');

select * from finish();
rollback;
