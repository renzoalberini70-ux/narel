-- El local no envía por Vía Cargo: se saca ese método de envío
-- (se conservan los demás tal como estén configurados desde el panel).
update public.store_settings
set shipping_methods = coalesce(
  (select jsonb_agg(m order by i)
     from jsonb_array_elements(shipping_methods) with ordinality as t(m, i)
    where m ->> 'id' <> 'viacargo'),
  '[]'::jsonb)
where id and shipping_methods @> '[{"id": "viacargo"}]';
