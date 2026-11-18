-- Panel: guardar productos, conjuntos con stock compartido, fotos, borrar.
begin;
select plan(14);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
create temp table result (k text primary key, v jsonb) on commit drop;
grant all on result to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

-- alta de una prenda
insert into result select 'remera', public.admin_save_product(jsonb_build_object(
  'name', 'Boxy Test', 'variant', 'Negra', 'slugBase', 'boxy-test-negra', 'category', 'boxys',
  'price', 26000, 'cost', 9000, 'sku', 'BX-01', 'visible', true, 'description', 'Algodón pesado',
  'details', jsonb_build_array('Algodón 24/1', ''),
  'images', jsonb_build_array('/images/a.jpg', '/images/b.jpg'),
  'sizeGroups', jsonb_build_array(jsonb_build_object('label', 'Talle', 'sizes', jsonb_build_array('S', 'M', 'L'))),
  'stock', jsonb_build_object('Talle|S', 2, 'Talle|M', 5, 'Talle|L', 0)));

select is((select v ->> 'slug' from result where k = 'remera'), 'boxy-test-negra', 'usa el slug sugerido');
select is((select count(*) from public.product_variants where product_id = (select (v ->> 'id')::uuid from result where k = 'remera'))::int, 3, 'crea los talles');
select is((select stock from public.product_variants where product_id = (select (v ->> 'id')::uuid from result where k = 'remera') and size = 'M'), 5, 'guarda el stock por talle');
select is((select details from public.products where id = (select (v ->> 'id')::uuid from result where k = 'remera')), array['Algodón 24/1'], 'descarta detalles vacíos');

-- otro con el mismo nombre → slug libre
select is(public.admin_save_product(jsonb_build_object('name', 'Boxy Test', 'variant', 'Negra 2', 'slugBase', 'boxy-test-negra', 'category', 'boxys',
  'price', 26000, 'visible', false, 'sizeGroups', jsonb_build_array(jsonb_build_object('label', 'Talle', 'sizes', jsonb_build_array('M'))))) ->> 'slug',
  'boxy-test-negra-2', 'no repite slugs');

-- editar: sacar un talle no toca los demás (conservan su id)
select public.admin_save_product(jsonb_build_object('id', (select v ->> 'id' from result where k = 'remera'),
  'name', 'Boxy Test', 'variant', 'Negra', 'slugBase', 'x', 'category', 'boxys', 'price', 27000, 'visible', true,
  'images', jsonb_build_array('/images/a.jpg', '/images/b.jpg'),
  'sizeGroups', jsonb_build_array(jsonb_build_object('label', 'Talle', 'sizes', jsonb_build_array('S', 'M'))),
  'stock', jsonb_build_object('Talle|S', 2, 'Talle|M', 5)));
select is((select count(*) from public.product_variants where product_id = (select (v ->> 'id')::uuid from result where k = 'remera'))::int, 2, 'borra el talle que se sacó');
select is((select slug from public.products where id = (select (v ->> 'id')::uuid from result where k = 'remera')), 'boxy-test-negra', 'si no cambia el nombre, no cambia el link');

-- conjunto: los grupos son sus prendas y el stock es el de ellas
insert into result select 'set', public.admin_save_product(jsonb_build_object(
  'name', 'Conjunto Test', 'slugBase', 'conjunto-test', 'category', 'conjuntos', 'price', 60000, 'visible', true,
  'includes', jsonb_build_array((select id from public.products where slug = 'zip-sx-negra'), (select id from public.products where slug = 'baggy-smoke')),
  'sizeGroups', jsonb_build_array(jsonb_build_object('label', 'Campera'), jsonb_build_object('label', 'Baggy')),
  'stock', jsonb_build_object('Campera|M', 4)));
select is((select array_agg(group_label order by position) from public.product_set_items where set_id = (select (v ->> 'id')::uuid from result where k = 'set')),
          array['Campera', 'Baggy'], 'el conjunto arma un selector por prenda');
select is((select count(*) from public.product_variants where product_id = (select (v ->> 'id')::uuid from result where k = 'set'))::int, 0, 'el conjunto no tiene talles propios');
select is((select v.stock from public.product_variants v join public.products p on p.id = v.product_id where p.slug = 'zip-sx-negra' and v.size = 'M'), 4,
          'el stock del conjunto es el de la campera (compartido)');

select public.admin_update_stock((select (v ->> 'id')::uuid from result where k = 'set'), '{"Baggy|40": 1}');
select is((select v.stock from public.product_variants v join public.products p on p.id = v.product_id where p.slug = 'baggy-smoke' and v.size = '40'), 1,
          'editar stock desde el conjunto edita la prenda');

select throws_ok($$ select public.admin_delete_product((select id from public.products where slug = 'baggy-smoke')) $$,
  'P0001', 'Es parte del conjunto "Conjunto Test": sacala del conjunto antes de borrarla', 'no deja borrar una prenda que está en un conjunto');

select public.admin_set_product_images((select (v ->> 'id')::uuid from result where k = 'remera'), array['/images/c.jpg'], 'append');
select is((select array_agg(url order by position) from public.product_media where kind = 'image' and product_id = (select (v ->> 'id')::uuid from result where k = 'remera')),
          array['/images/a.jpg', '/images/b.jpg', '/images/c.jpg'], 'agregar fotos las suma al final');

select public.admin_move_category('zapatillas', -1);
select is((select array_agg(slug order by position) from public.categories where slug in ('camperas', 'zapatillas')), array['zapatillas', 'camperas'], 'mover categoría cambia el orden');

select * from finish();
rollback;
