-- ─────────────────────────────────────────────────────────────
-- NAREL — datos iniciales (los mismos de lib/catalog.ts)
-- Local:  npx supabase db reset            (corre migraciones + este seed)
-- Remoto: npx supabase db push --include-seed   (solo la primera vez)
--
-- Las fotos apuntan a /public/images y /public/videos del repo, así funcionan
-- sin subir nada. Cuando se suban al bucket "products", se cambian las url.
-- TODO: stock real — se cargó 10 por talle (0 en los talles que estaban agotados).
-- TODO: precios reales (los marcados con TODO en catalog.ts).
-- ─────────────────────────────────────────────────────────────

insert into public.categories (slug, name, position, default_sizes) values
  ('conjuntos',  'Conjuntos',  1, array['S','M','L','XL','XXL']),
  ('baggies',    'Baggies',    2, array['38','40','42','44','46','48']),
  ('bermudas',   'Bermudas',   3, array['38','40','42','44','46','48']),
  ('boxys',      'Boxys',      4, array['S','M','L','XL','XXL']),
  ('buzos',      'Buzos',      5, array['S','M','L','XL','XXL']),
  ('camperas',   'Camperas',   6, array['S','M','L','XL','XXL']),
  ('zapatillas', 'Zapatillas', 7, array['37','38','39','40','41','42','43','44']);

insert into public.promos (slug, qty, title, kicker, total, image_url, image_position, position) values
  ('baggies',  2, 'Baggies',          'Denim oversize · bordado',          58000, '/images/baggy-savaige-back.jpg',  '50% 60%', 1),
  ('bermudas', 2, 'Bermudas Baggies', 'Corte ancho · tiro bajo',           40000, '/images/baggy-jaque-mate-duo.jpg', '50% 78%', 2), -- TODO foto real
  ('boxys',    2, 'Boxys',            'Remeras boxy fit · algodón pesado', 26000, '/images/zip-sx-store-2.jpg',       '50% 30%', 3); -- TODO foto real

insert into public.products (slug, name, variant, description, category_id, price, compare_at, installments, promo_id, added_at)
select v.slug, v.name, v.variant, v.description, c.id, v.price, v.compare_at, v.installments, pr.id, now() - make_interval(days => v.days_ago)
from (values
  ('stroye-logan-puff', 'Stroye Logan Puff', 'Negro / blanco · llamas',
   'Zapatilla skate de gamuza y lona negra con llamas blancas aplicadas, cordones puff extra anchos y suela vulcanizada blanca.',
   'zapatillas', 75000, null::numeric, 3, null::text, 0),
  ('dc-court-graffik-white', 'DC Court Graffik White', 'Blanco / negro',
   'La clásica DC Court Graffik en cuero blanco con detalles negros texturados, capellada acolchada y cordones anchos.',
   'zapatillas', 95000, null, 3, null, 0),
  ('zip-pink-dark-moon', 'Zip Pink Dark Moon', 'Rosa · bordado Dark Moon',
   'Campera zip rosa de frisa pesada, capucha amplia y bordado "Dark Moon" en el frente. De la campaña "Narel si garpa": rompiendo estereotipos con el color más bardeado del streetwear.',
   'camperas', 52000, null, 3, null, 0),
  ('conjunto-cross-jaque-mate', 'Conjunto Cross × Jaque Mate', 'Campera zip gris + baggy negro',
   'El combo de la temporada: campera zip Cross gris con bordado gótico y vivos blancos, más el baggy Jaque Mate en denim negro con bordado en los bolsillos. Elegí el talle de cada prenda.',
   'conjuntos', 85000, 97000, 3, null, 2),
  ('baggy-jaque-mate', 'Baggy Jaque Mate', 'Negro denim · bordado',
   'Denim negro de peso medio, calce baggy de tiro medio y botamanga ancha. Bordado "Jaque / Mate" en ambos bolsillos traseros.',
   'baggies', 45000, null, 3, 'baggies', 5),
  ('baggy-savaige', 'Baggy Savaige', 'Gris nevado · carpenter',
   'Lavado nevado con desgaste en muslos, presilla carpenter lateral y estampa "Savaige" en los bolsillos traseros.',
   'baggies', 45000, null, 3, 'baggies', 40),
  ('zip-cross-plk', 'Campera Zip Cross', 'Gris / negro · bordado',
   'Frisa pesada, cierre doble de dos vías, vivos blancos en mangas y bordado gótico Cross en el frente. Calce oversize cropped.',
   'camperas', 52000, null, 3, null, 8),
  ('hoodie-thorn-blanco', 'Hoodie Thorn', 'Blanco hueso · paneles negros',
   'Buzo canguro de frisa con paneles laterales en contraste, estampa tribal Thorn en pecho, espalda y mangas.',
   'buzos', 38000, null, 3, null, 30),
  ('baggy-smoke', 'Baggy Smoke', 'Gris gastado · carpenter',
   'Lavado gris humo con efecto gastado, calce extra ancho y presilla carpenter.',
   'baggies', 43000, null, 3, 'baggies', 45),
  ('hoodie-thorn-negro', 'Hoodie Thorn', 'Negro · paneles blancos',
   'Buzo canguro negro con paneles laterales blancos y estampa tribal Thorn en blanco.',
   'buzos', 38000, null, 3, null, 12),
  ('zip-sx-negra', 'Campera Zip SX', 'Negro · print plata',
   'Campera de frisa con print SX plateado de gran tamaño, paneles laterales grises y puños elastizados.',
   'camperas', 50000, null, 3, null, 50),
  ('zip-sx-gris', 'Campera Zip SX', 'Gris · print negro',
   'Versión gris de la Zip SX con print negro.',
   'camperas', 50000, null, 3, null, 60)
) as v(slug, name, variant, description, category, price, compare_at, installments, promo, days_ago)
join public.categories c on c.slug = v.category
left join public.promos pr on pr.slug = v.promo;

-- fotos (position 0 = principal, 1 = hover) y videos
insert into public.product_media (product_id, kind, url, position)
select p.id, x.kind::public.media_kind, m.url, m.ord - 1
from (values
  ('stroye-logan-puff',         'image', array['/images/stroye-logan-puff-1.jpg', '/images/stroye-logan-puff-2.jpg']),
  ('dc-court-graffik-white',    'image', array['/images/dc-court-graffik-1.jpg', '/images/dc-court-graffik-2.jpg']),
  ('zip-pink-dark-moon',        'image', array['/images/pink-si-garpa-poster.jpg', '/images/pink-dark-moon-poster.jpg']),
  ('zip-pink-dark-moon',        'video', array['/videos/pink-si-garpa-hd.mp4', '/videos/pink-dark-moon.mp4']),
  ('conjunto-cross-jaque-mate', 'image', array['/images/conjunto-cross-jaque.jpg', '/images/baggy-jaque-mate-duo.jpg', '/images/zip-plk-cross-2.jpg', '/images/baggy-jaque-mate-flat.jpg']),
  ('baggy-jaque-mate',          'image', array['/images/baggy-jaque-mate-flat.jpg', '/images/baggy-jaque-mate-duo-2.jpg', '/images/baggy-jaque-mate-duo.jpg']),
  ('baggy-savaige',             'image', array['/images/baggy-savaige-flat.jpg', '/images/baggy-savaige-back.jpg', '/images/baggy-smoke-front.jpg']),
  ('zip-cross-plk',             'image', array['/images/zip-plk-cross-1.jpg', '/images/zip-plk-cross-2.jpg', '/images/zip-plk-cross-3.jpg']),
  ('hoodie-thorn-blanco',       'image', array['/images/hoodie-thorn-blanco-1.jpg', '/images/hoodie-thorn-blanco-back.jpg', '/images/hoodie-thorn-blanco-2.jpg']),
  ('baggy-smoke',               'image', array['/images/baggy-smoke-front.jpg', '/images/baggy-savaige-back.jpg']),
  ('hoodie-thorn-negro',        'image', array['/images/hoodie-thorn-negro-1.jpg', '/images/lookbook-thorn-duo.jpg']),
  ('zip-sx-negra',              'image', array['/images/zip-sx-store-2.jpg', '/images/zip-sx-store-1.jpg', '/images/zip-sx-crew.jpg']),
  ('zip-sx-gris',               'image', array['/images/zip-sx-crew.jpg', '/images/zip-sx-store-1.jpg'])
) as x(slug, kind, urls)
join public.products p on p.slug = x.slug
cross join lateral unnest(x.urls) with ordinality as m(url, ord);

-- talles con stock (el conjunto no lleva: usa los de sus prendas)
insert into public.product_variants (product_id, group_label, size, position, stock)
select p.id, 'Talle', s.size, s.ord - 1, case when s.size = any (x.sold) then 0 else 10 end
from (values
  ('stroye-logan-puff',      array['37','38','39','40','41','42','43','44'], array[]::text[]),
  ('dc-court-graffik-white', array['37','38','39','40','41','42','43','44'], array[]::text[]),
  ('zip-pink-dark-moon',     array['S','M','L','XL','XXL'],                  array[]::text[]),
  ('baggy-jaque-mate',       array['38','40','42','44','46','48'],           array['48']),
  ('baggy-savaige',          array['38','40','42','44','46','48'],           array[]::text[]),
  ('zip-cross-plk',          array['S','M','L','XL','XXL'],                  array[]::text[]),
  ('hoodie-thorn-blanco',    array['S','M','L','XL','XXL'],                  array[]::text[]),
  ('baggy-smoke',            array['38','40','42','44','46','48'],           array[]::text[]),
  ('hoodie-thorn-negro',     array['S','M','L','XL','XXL'],                  array['S']),
  ('zip-sx-negra',           array['S','M','L','XL','XXL'],                  array[]::text[]),
  ('zip-sx-gris',            array['S','M','L','XL','XXL'],                  array['S','M','L','XL','XXL'])  -- agotada
) as x(slug, sizes, sold)
join public.products p on p.slug = x.slug
cross join lateral unnest(x.sizes) with ordinality as s(size, ord);

-- conjunto Cross × Jaque Mate = Campera Zip Cross + Baggy Jaque Mate
insert into public.product_set_items (set_id, item_id, group_label, position)
select s.id, i.id, x.label, x.pos
from (values
  ('conjunto-cross-jaque-mate', 'zip-cross-plk',    'Campera', 0),
  ('conjunto-cross-jaque-mate', 'baggy-jaque-mate', 'Baggy',   1)
) as x(set_slug, item_slug, label, pos)
join public.products s on s.slug = x.set_slug
join public.products i on i.slug = x.item_slug;

-- home (conjunto destacado y drop en video), anuncios y envíos
update public.store_settings
set featured_set_id  = (select id from public.products where slug = 'conjunto-cross-jaque-mate'),
    video_drop_id    = (select id from public.products where slug = 'zip-pink-dark-moon'),
    announcements    = array[
      'Sector 2x1 activo',
      '20% OFF abonando por transferencia',
      '2 Baggies x $58.000',
      '2 Bermudas Baggies x $40.000',
      '2 Boxys x $26.000',
      'Envíos a todo el país',
      'Seguinos en IG @narel_local'
    ],
    -- precio por zona de código postal (z1 Santa Fe capital … z5 Patagonia; null = no llega). Ver migración shipping_zones.
    shipping_methods = '[
      {"id": "moto",     "label": "Moto (Santa Fe capital y alrededores)", "price": 3500,  "zones": [3500, null, null, null, null]},
      {"id": "correo",   "label": "Correo Argentino",                      "price": 9500,  "zones": [5000, 7500, 9500, 12000, 15000]},
      {"id": "andreani", "label": "Andreani",                              "price": 10500, "zones": [5500, 8000, 10500, 13000, 16500]},
      {"id": "viacargo", "label": "Vía Cargo",                             "price": 10000, "zones": [5500, 7500, 10000, 12500, 16000]},
      {"id": "retiro",   "label": "Retiro en local",                       "price": 0,     "pickup": true}
    ]', -- TODO: confirmar precios con el local
    -- datos para transferir (privado: solo lo ve el panel). Confirmados por el local.
    transfer_info    = E'Alias: NAREL.LOCAL\nCVU: 0000003100037207816075\nTitular: Olivares Wanda Magali (Mercado Pago)'
where id;
