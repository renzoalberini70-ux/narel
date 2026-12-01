-- Pasarela de pago: clave del servidor, pagos de Mercado Pago, estado público del pedido y comprobantes.
begin;
select plan(22);

insert into public.payment_gateway_keys (key_hash)
values (encode(extensions.digest('clave-de-prueba-del-servidor-0123456789', 'sha256'), 'hex'))
on conflict (id) do update set key_hash = excluded.key_hash;
update public.store_settings set transfer_info = 'Alias: NAREL.LOCAL' where id;

create temp table ids on commit drop as
select (select id from public.products where slug = 'zip-cross-plk') as campera;
create temp table k on commit drop as select 'clave-de-prueba-del-servidor-0123456789'::text as key;
grant select on ids, k to anon, authenticated;

create function pg_temp.stock_s() returns integer language sql as $$
  select v.stock from public.product_variants v join public.products p on p.id = v.product_id
   where p.slug = 'zip-cross-plk' and v.size = 'S';
$$;
grant execute on function pg_temp.stock_s() to anon, authenticated;
create temp table before on commit drop as select pg_temp.stock_s() as s;
grant select on before to anon, authenticated;

set local role anon;

-- pedido con tarjeta (precio de lista) y otro por transferencia
select lives_ok($$ select public.create_web_order('PAYCARD2',
  jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)),
  '{"name":"Ana Paz","phone":"3425550000","email":"ana@test.com","paymentMethod":"tarjeta","shipping":{"methodId":"retiro"}}') $$,
  'pedido con tarjeta');
select lives_ok($$ select public.create_web_order('PAYTRAN2',
  jsonb_build_array(jsonb_build_object('productId', (select campera from ids), 'size', 'S', 'qty', 1)),
  '{"name":"Ana Paz","phone":"3425550000","paymentMethod":"transferencia","shipping":{"methodId":"retiro"}}') $$,
  'pedido por transferencia');

-- ── estado público ──
select is(public.web_order_status('PAYCARD2') ->> 'status', 'esperando_pago', 'el cliente ve el estado de su pedido');
select is(public.web_order_status('paycard2') ->> 'firstName', 'Ana', 'solo el nombre de pila');
select ok(not (public.web_order_status('PAYCARD2') ? 'phone'), 'sin teléfono ni datos personales');
select is(public.web_order_status('PAYCARD2') ->> 'transferInfo', '', 'los datos bancarios no aparecen si no paga por transferencia');
select is(public.web_order_status('PAYTRAN2') ->> 'transferInfo', 'Alias: NAREL.LOCAL', 'los datos bancarios aparecen si paga por transferencia');
select is(public.web_order_status('NOEXISTE'), null, 'un código que no existe no devuelve nada');

-- ── funciones del servidor ──
select throws_ok($$ select public.gateway_order('cualquier-cosa-que-no-es-la-clave-000', 'PAYCARD2') $$, '42501', null, 'sin la clave no se leen pedidos');
select throws_ok($$ select public.gateway_record_payment('cualquier-cosa-que-no-es-la-clave-000', '{"orderCode":"PAYCARD2","providerId":"1","status":"approved","amount":999999}') $$,
  '42501', null, 'sin la clave no se puede aprobar un pago');
select is(public.gateway_order((select key from k), 'PAYCARD2') ->> 'email', 'ana@test.com', 'con la clave el servidor lee lo que necesita para cobrar');
select throws_ok($$ select * from public.payments $$, '42501', null, 'anon no ve los pagos');

-- pago pendiente (cupón) → sigue esperando
select is(public.gateway_record_payment((select key from k),
  '{"orderCode":"PAYCARD2","providerId":"111","status":"pending","type":"ticket","method":"rapipago","amount":52000,"ticketUrl":"https://mp/cupon"}'),
  'esperando_pago', 'un pago pendiente no cambia el pedido');
select is(public.web_order_status('PAYCARD2') -> 'payment' ->> 'ticketUrl', 'https://mp/cupon', 'el cliente ve el cupón para pagar');

-- pago por menos del total → no se aprueba solo
select is(public.gateway_record_payment((select key from k),
  '{"orderCode":"PAYCARD2","providerId":"222","status":"approved","amount":100}'),
  'esperando_pago', 'un pago que no cubre el total no marca el pedido pagado');

-- pago aprobado completo → pagado y stock descontado
select is(public.gateway_record_payment((select key from k),
  '{"orderCode":"PAYCARD2","providerId":"333","status":"approved","type":"credit_card","method":"visa","installments":3,"amount":52000}'),
  'pagado', 'un pago aprobado por el total marca el pedido pagado');
select is(pg_temp.stock_s(), (select s from before) - 1, 'y descuenta el stock una sola vez');
select is(public.gateway_record_payment((select key from k),
  '{"orderCode":"PAYCARD2","providerId":"333","status":"approved","type":"credit_card","method":"visa","installments":3,"amount":52000}'),
  'pagado', 'el mismo aviso repetido no hace nada nuevo');
select is(pg_temp.stock_s(), (select s from before) - 1, 'el aviso repetido no vuelve a descontar');
select throws_ok($$ select public.gateway_record_payment((select key from k),
  '{"orderCode":"PAYTRAN2","providerId":"333","status":"approved","amount":52000}') $$,
  'P0001', 'El pago pertenece a otro pedido', 'un pago no se puede reasignar a otro pedido');

-- ── comprobante ──
select ok(public.receipt_upload_allowed('PAYTRAN2/comprobante.jpg'), 'se puede subir el comprobante de una transferencia pendiente');
select ok(not public.receipt_upload_allowed('PAYCARD2/comprobante.jpg'), 'no se suben comprobantes a pedidos que no son por transferencia');

select * from finish();
rollback;
