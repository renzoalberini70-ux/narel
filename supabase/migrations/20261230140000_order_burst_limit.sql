-- Lanzamiento: el freno de pedidos web era de 60 cada 10 minutos para toda la tienda. Pasa a 1.500.
do $$
declare
  v_def text := pg_get_functiondef('public.create_web_order(text,jsonb,jsonb)'::regprocedure);
  v_new text := replace(v_def, 'interval ''10 minutes'') >= 60 then', 'interval ''10 minutes'') >= 1500 then');
begin
  if v_new = v_def then
    raise exception 'No se encontró el límite de pedidos en create_web_order';
  end if;
  execute v_new;
end;
$$;
