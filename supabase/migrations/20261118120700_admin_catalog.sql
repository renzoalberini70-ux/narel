-- ─────────────────────────────────────────────────────────────
-- NAREL — Funciones del panel para el catálogo (solo admin)
-- Guardar un producto toca varias tablas (producto, fotos, talles, conjunto):
-- acá va todo junto en una transacción, o no se guarda nada.
--
-- Stock con clave "grupo|talle" igual que el panel: "Talle|M", "Campera|L".
-- En un conjunto, "Campera|L" es el stock de la campera que lo forma (compartido).
-- ─────────────────────────────────────────────────────────────

-- Talles de un producto como los ve el panel: [{label, sizes[]}] (para conjuntos, los de sus prendas).
create or replace function public.product_stock_targets(p_product_id uuid)
returns table (group_label text, group_pos integer, size text, size_pos integer, variant_id uuid, stock integer)
language sql
stable
security definer
set search_path = ''
as $$
  select v.group_label, v.group_position, v.size, v.position, v.id, v.stock
    from public.product_variants v
   where v.product_id = p_product_id
     and not exists (select 1 from public.product_set_items s where s.set_id = p_product_id)
  union all
  select s.group_label, s.position, v.size, v.position, v.id, v.stock
    from public.product_set_items s
    join public.product_variants v on v.product_id = s.item_id
   where s.set_id = p_product_id;
$$;

-- Aplica un mapa de stock { "Talle|M": 3, … }. Claves que no existen se ignoran.
create or replace function public.apply_stock_map(p_product_id uuid, p_stock jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_stock is null or jsonb_typeof(p_stock) <> 'object' then
    return;
  end if;
  update public.product_variants v
     set stock = greatest(0, floor(coalesce(nullif(e.value #>> '{}', '')::numeric, 0)))::integer
    from public.product_stock_targets(p_product_id) t
    join jsonb_each(p_stock) e on e.key = t.group_label || '|' || t.size
   where v.id = t.variant_id
     and jsonb_typeof(e.value) in ('number', 'string');
end;
$$;

-- admin_save_product(p) — alta / edición. p es el ProductInput del panel, más slugBase (slug sugerido).
create or replace function public.admin_save_product(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid;
  v_old      public.products;
  v_name     text := left(btrim(coalesce(p ->> 'name', '')), 120);
  v_variant  text := left(btrim(coalesce(p ->> 'variant', '')), 120);
  v_price    numeric := round(coalesce(nullif(p ->> 'price', '')::numeric, 0));
  v_compare  numeric := round(coalesce(nullif(p ->> 'compareAt', '')::numeric, 0));
  v_inst     integer := floor(coalesce(nullif(p ->> 'installments', '')::numeric, 0));
  v_cost     numeric := round(coalesce(nullif(p ->> 'cost', '')::numeric, 0));
  v_cat      uuid;
  v_promo    uuid;
  v_slug     text;
  v_root     text;
  v_n        integer := 2;
  v_added    timestamptz;
  v_includes uuid[];
  v_labels   text[];
  v_g        jsonb;
  v_gi       integer := 0;
  v_s        text;
  v_si       integer;
  v_keep     uuid[] := '{}'::uuid[];
  v_vid      uuid;
  v_key      text;
begin
  perform public.require_admin();

  if v_name = '' then raise exception 'Falta el nombre'; end if;
  if v_price <= 0 then raise exception 'Falta el precio'; end if;
  select id into v_cat from public.categories where slug = p ->> 'category';
  if v_cat is null then raise exception 'Elegí una categoría'; end if;
  select id into v_promo from public.promos where slug = nullif(p ->> 'promoId', '');

  if nullif(p ->> 'id', '') is not null then
    select * into v_old from public.products where id = (p ->> 'id')::uuid for update;
    if not found then raise exception 'El producto no existe (¿lo borraron?)'; end if;
  end if;

  -- slug: se mantiene si no cambió el nombre; si no, uno libre a partir de slugBase
  if v_old.id is not null and v_old.name = v_name and v_old.variant = v_variant then
    v_slug := v_old.slug;
  else
    v_root := coalesce(nullif(regexp_replace(lower(coalesce(p ->> 'slugBase', '')), '[^a-z0-9]+', '-', 'g'), ''), 'producto');
    v_root := btrim(v_root, '-');
    if v_root = '' then v_root := 'producto'; end if;
    v_slug := v_root;
    while exists (select 1 from public.products where slug = v_slug and id is distinct from v_old.id) loop
      v_slug := v_root || '-' || v_n;
      v_n := v_n + 1;
    end loop;
  end if;

  if nullif(p ->> 'addedAt', '') is not null then
    v_added := (left(p ->> 'addedAt', 10) || 'T12:00:00-03:00')::timestamptz;
  end if;

  -- prendas del conjunto (existentes, que no sean el mismo producto)
  select coalesce(array_agg(x.id order by x.ord), '{}')
    into v_includes
    from (select distinct on (pr.id) pr.id, e.ord
            from jsonb_array_elements_text(coalesce(p -> 'includes', '[]')) with ordinality e(val, ord)
            join public.products pr on pr.id::text = e.val
           where pr.id is distinct from v_old.id
           order by pr.id, e.ord) x;

  if v_old.id is null then
    insert into public.products (slug, name, category_id, price)
    values (v_slug, v_name, v_cat, v_price) returning id into v_id;
  else
    v_id := v_old.id;
  end if;

  update public.products set
    slug         = v_slug,
    name         = v_name,
    variant      = v_variant,
    description  = left(btrim(coalesce(p ->> 'description', '')), 3000),
    details      = coalesce((select array_agg(left(btrim(d), 200)) from jsonb_array_elements_text(coalesce(p -> 'details', '[]')) d where btrim(d) <> ''), '{}'),
    category_id  = v_cat,
    price        = v_price,
    compare_at   = case when v_compare > v_price then v_compare end,
    installments = case when v_inst > 1 then least(v_inst, 24) end,
    cost         = case when v_cost > 0 then v_cost end,
    sku          = nullif(left(btrim(coalesce(p ->> 'sku', '')), 60), ''),
    promo_id     = v_promo,
    active       = coalesce((p ->> 'visible')::boolean, false),
    added_at     = coalesce(v_added, v_old.added_at, now())
  where id = v_id;

  -- fotos y videos
  delete from public.product_media where product_id = v_id;
  insert into public.product_media (product_id, kind, url, position)
  select v_id, 'image', left(u, 500), (ord - 1)::integer
    from jsonb_array_elements_text(coalesce(p -> 'images', '[]')) with ordinality as x(u, ord) where btrim(u) <> '';
  insert into public.product_media (product_id, kind, url, position)
  select v_id, 'video', left(u, 500), (ord - 1)::integer
    from jsonb_array_elements_text(coalesce(p -> 'videos', '[]')) with ordinality as x(u, ord) where btrim(u) <> '';

  if cardinality(v_includes) > 0 then
    -- ── conjunto: usa el stock de sus prendas ──
    delete from public.product_variants where product_id = v_id;
    delete from public.product_set_items where set_id = v_id;
    select coalesce(array_agg(btrim(g ->> 'label') order by ord), '{}')
      into v_labels
      from jsonb_array_elements(coalesce(p -> 'sizeGroups', '[]')) with ordinality as x(g, ord);
    for i in 1 .. cardinality(v_includes) loop
      -- etiqueta del selector: la que vino del panel, o el nombre de la categoría de la prenda
      v_key := coalesce(
        nullif(v_labels[i], ''),
        (select c.name from public.products pr join public.categories c on c.id = pr.category_id where pr.id = v_includes[i]),
        'Prenda ' || i);
      if exists (select 1 from public.product_set_items s where s.set_id = v_id and s.group_label = v_key) then
        v_key := v_key || ' ' || i;
      end if;
      insert into public.product_set_items (set_id, item_id, group_label, position)
      values (v_id, v_includes[i], v_key, i - 1);
    end loop;
  else
    -- ── prenda suelta: talles propios ──
    delete from public.product_set_items where set_id = v_id;
    if jsonb_array_length(coalesce(p -> 'sizeGroups', '[]')) = 0 then
      raise exception 'Cargá al menos un talle';
    end if;
    for v_g in select value from jsonb_array_elements(p -> 'sizeGroups') loop
      v_si := 0;
      for v_s in select value from jsonb_array_elements_text(coalesce(v_g -> 'sizes', '[]')) loop
        insert into public.product_variants (product_id, group_label, group_position, size, position, stock)
        values (v_id, coalesce(nullif(btrim(v_g ->> 'label'), ''), 'Talle'), v_gi, v_s, v_si, 0)
        on conflict (product_id, group_label, size)
          do update set group_position = excluded.group_position, position = excluded.position
        returning id into v_vid;
        v_keep := v_keep || v_vid;
        v_si := v_si + 1;
      end loop;
      v_gi := v_gi + 1;
    end loop;
    if cardinality(v_keep) = 0 then
      raise exception 'Cargá al menos un talle';
    end if;
    delete from public.product_variants where product_id = v_id and not (id = any (v_keep));
  end if;

  perform public.apply_stock_map(v_id, p -> 'stock');
  return jsonb_build_object('id', v_id, 'slug', v_slug);
end;
$$;

-- Varios productos de una vez (importar stock). Si uno falla, no se guarda ninguno.
create or replace function public.admin_save_products(p_list jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p jsonb;
  v_n integer := 0;
begin
  perform public.require_admin();
  for v_p in select value from jsonb_array_elements(coalesce(p_list, '[]')) loop
    perform public.admin_save_product(v_p);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

create or replace function public.admin_update_stock(p_product_id uuid, p_stock jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'El producto no existe (¿lo borraron?)';
  end if;
  perform public.apply_stock_map(p_product_id, p_stock);
  update public.products set updated_at = now() where id = p_product_id;
end;
$$;

-- Fotos masivas: reemplaza o agrega fotos al final.
create or replace function public.admin_set_product_images(p_product_id uuid, p_urls text[], p_mode text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start integer := 0;
begin
  perform public.require_admin();
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'El producto no existe (¿lo borraron?)';
  end if;
  if p_mode = 'replace' then
    delete from public.product_media where product_id = p_product_id and kind = 'image';
  else
    select coalesce(max(position) + 1, 0) into v_start from public.product_media where product_id = p_product_id and kind = 'image';
  end if;
  insert into public.product_media (product_id, kind, url, position)
  select p_product_id, 'image', u, v_start + (ord - 1)::integer
    from unnest(p_urls) with ordinality as x(u, ord) where btrim(coalesce(u, '')) <> '';
  update public.products set updated_at = now() where id = p_product_id;
end;
$$;

create or replace function public.admin_delete_product(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_set text;
begin
  perform public.require_admin();
  select s.name into v_set
    from public.product_set_items si join public.products s on s.id = si.set_id
   where si.item_id = p_product_id limit 1;
  if v_set is not null then
    raise exception 'Es parte del conjunto "%": sacala del conjunto antes de borrarla', v_set;
  end if;
  update public.store_settings set featured_set_id = null where featured_set_id = p_product_id;
  update public.store_settings set video_drop_id   = null where video_drop_id   = p_product_id;
  delete from public.products where id = p_product_id;
  if not found then raise exception 'El producto no existe (¿lo borraron?)'; end if;
end;
$$;

-- Subir / bajar una categoría en el orden del catálogo.
create or replace function public.admin_move_category(p_slug text, p_dir integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_i   integer;
  v_j   integer;
begin
  perform public.require_admin();
  select array_agg(id order by position, created_at) into v_ids from public.categories;
  v_i := array_position(v_ids, (select id from public.categories where slug = p_slug));
  if v_i is null then raise exception 'La categoría no existe'; end if;
  v_j := v_i + sign(p_dir)::integer;
  if v_j < 1 or v_j > cardinality(v_ids) then return; end if;
  v_ids[v_i] := v_ids[v_j];
  v_ids[v_j] := (select id from public.categories where slug = p_slug);
  update public.categories c set position = x.ord
    from unnest(v_ids) with ordinality as x(id, ord) where c.id = x.id;
end;
$$;

revoke execute on function public.product_stock_targets(uuid)  from public, anon, authenticated;
revoke execute on function public.apply_stock_map(uuid, jsonb) from public, anon, authenticated;

revoke execute on function public.admin_save_product(jsonb)                     from public, anon;
revoke execute on function public.admin_save_products(jsonb)                    from public, anon;
revoke execute on function public.admin_update_stock(uuid, jsonb)               from public, anon;
revoke execute on function public.admin_set_product_images(uuid, text[], text)  from public, anon;
revoke execute on function public.admin_delete_product(uuid)                    from public, anon;
revoke execute on function public.admin_move_category(text, integer)            from public, anon;
grant  execute on function public.admin_save_product(jsonb)                     to authenticated;
grant  execute on function public.admin_save_products(jsonb)                    to authenticated;
grant  execute on function public.admin_update_stock(uuid, jsonb)               to authenticated;
grant  execute on function public.admin_set_product_images(uuid, text[], text)  to authenticated;
grant  execute on function public.admin_delete_product(uuid)                    to authenticated;
grant  execute on function public.admin_move_category(text, integer)            to authenticated;
