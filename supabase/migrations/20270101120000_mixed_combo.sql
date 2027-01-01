-- ─────────────────────────────────────────────────────────────
-- Combo mixto: 1 Boxy + 1 Bermuda a precio cerrado. Es un AGREGADO: los combos del Sector 2x1 no cambian.
--
-- Junta una prenda de cada uno de dos combos de precio fijo (promos.fixed_price), sin cargar nada en los productos.
-- Una prenda nunca cuenta en dos combos: se elige la forma más barata de combinar todo el pedido, y si empatan
-- quedan los combos de siempre. Misma cuenta en el sitio: lib/combos.ts (npm test compara las dos).
--
-- Va en una tabla aparte (no en promos) para que la versión anterior del sitio no lo muestre como un "2x".
-- Arranca APAGADO: esta migración sola no cambia ningún precio. Se prende en el panel → Secciones, con el sitio
-- nuevo ya publicado. Para volver a la versión anterior del sitio, apagarlo antes.
-- No toca los pedidos que ya existen.
-- ─────────────────────────────────────────────────────────────

create table public.mixed_combo (
  id               boolean primary key default true check (id), -- una sola fila
  title            text          not null check (length(btrim(title)) > 0),
  promo_a          uuid          not null references public.promos (id) on delete cascade,
  promo_b          uuid          not null references public.promos (id) on delete cascade,
  total            numeric(12,2) not null check (total > 0),
  credit_surcharge numeric(4,3)  not null default 0 check (credit_surcharge between 0 and 2),
  debit_surcharge  numeric(4,3)  not null default 0 check (debit_surcharge between 0 and 2),
  active           boolean       not null default false,
  updated_at       timestamptz   not null default now(),
  check (promo_a <> promo_b)
);
comment on table public.mixed_combo is 'Combo mixto: una prenda del combo promo_a + una del combo promo_b por total (efectivo / transferencia / Mercado Pago). Con tarjeta, total + recargo.';

create trigger mixed_combo_updated_at before update on public.mixed_combo
  for each row execute function public.set_updated_at();

-- mismos permisos que los otros combos: la tienda lee el activo, lo edita solo un superadmin
alter table public.mixed_combo enable row level security;
revoke all on public.mixed_combo from anon, authenticated;
grant select on public.mixed_combo to anon, authenticated;
grant update on public.mixed_combo to authenticated;
create policy "Catálogo: ver combo mixto activo" on public.mixed_combo
  for select to anon, authenticated using (active or (select public.is_admin()));
create policy "Superadmin: edición en combo mixto" on public.mixed_combo
  for update to authenticated using ((select public.is_superadmin())) with check ((select public.is_superadmin()));

insert into public.mixed_combo (title, promo_a, promo_b, total, credit_surcharge, debit_surcharge)
select 'Boxy + Bermuda', a.id, b.id, 49999, a.credit_surcharge, a.debit_surcharge
  from public.promos a, public.promos b where a.slug = 'boxys' and b.slug = 'bermudas';

-- Igual que antes (20261230130000) más el combo mixto al final.
create or replace function public.order_apply_combos(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_on boolean := coalesce((select (home_sections ->> 'promos')::boolean from public.store_settings where id), true);
  r    record;
  x    record; -- lo que baja el combo mixto, para cada medio de pago (0 si no conviene)
begin
  select
    coalesce(sum(g.list_in)                          filter (where not g.fixed), 0) as combo_list,
    coalesce(sum(g.sets * g.total)                   filter (where not g.fixed), 0) as combo_total,
    coalesce(sum(g.sets * round(g.total * (1 + g.c))) filter (where not g.fixed), 0) as combo_credit,
    coalesce(sum(g.sets * round(g.total * (1 + g.d))) filter (where not g.fixed), 0) as combo_debit,
    coalesce(sum(g.list_all)                         filter (where g.fixed), 0) as fixed_list,
    -- el combo nunca sale más caro que sus prendas sueltas
    coalesce(sum(g.list_all - g.list_in     + least(g.sets * g.total, g.list_in))                             filter (where g.fixed), 0) as fixed_cash,
    coalesce(sum(g.credit_all - g.credit_in + least(g.sets * round(g.total * (1 + g.c)), g.credit_in)) filter (where g.fixed), 0) as fixed_credit,
    coalesce(sum(g.debit_all - g.debit_in   + least(g.sets * round(g.total * (1 + g.d)), g.debit_in))  filter (where g.fixed), 0) as fixed_debit
  into r
  from (
    select u.fixed, u.total, u.c, u.d, u.sets,
           sum(u.price)                                                                    as list_all,
           sum(round(u.price * (1 + u.c)))                                                 as credit_all,
           sum(round(u.price * (1 + u.d)))                                                 as debit_all,
           coalesce(sum(u.price)                    filter (where u.rn <= u.sets * u.need), 0) as list_in,
           coalesce(sum(round(u.price * (1 + u.c))) filter (where u.rn <= u.sets * u.need), 0) as credit_in,
           coalesce(sum(round(u.price * (1 + u.d))) filter (where u.rn <= u.sets * u.need), 0) as debit_in
      from (
        select pr.id as promo_id, pr.fixed_price as fixed, pr.total, pr.credit_surcharge as c, pr.debit_surcharge as d,
               pr.qty as need, i.unit_price as price,
               row_number() over (partition by pr.id order by i.unit_price desc, i.position) as rn,
               case when v_on and pr.active then count(*) over (partition by pr.id) / pr.qty else 0 end as sets
          from public.order_items i
          join public.products p on p.id = i.product_id
          join public.promos pr  on pr.id = p.promo_id
         cross join lateral generate_series(1, i.qty)
         where i.order_id = p_order_id
      ) u
     group by u.promo_id, u.fixed, u.total, u.c, u.d, u.sets
  ) g;

  -- ── combo mixto: una prenda de cada grupo ──
  -- Se prueban todas las cantidades posibles (m = 0, 1, 2…): las primeras m prendas de cada grupo van al combo mixto
  -- y con las demás se arman los combos de siempre. Queda la más barata; m = 0 es la cuenta de arriba.
  with mx as (
    select mc.promo_a, mc.promo_b, mc.total, round(mc.total * (1 + mc.credit_surcharge)) as credit, round(mc.total * (1 + mc.debit_surcharge)) as debit
      from public.mixed_combo mc
      join public.promos a on a.id = mc.promo_a and a.active and a.fixed_price
      join public.promos b on b.id = mc.promo_b and b.active and b.fixed_price
     where mc.active and v_on
  ), units as (
    select pr.id as promo_id, pr.qty, pr.total, pr.credit_surcharge as c, pr.debit_surcharge as d, i.unit_price as price,
           row_number() over (partition by pr.id order by i.unit_price desc, i.position) as rn,
           count(*)     over (partition by pr.id) as n
      from mx
      join public.promos pr     on pr.id in (mx.promo_a, mx.promo_b)
      join public.products p    on p.promo_id = pr.id
      join public.order_items i on i.product_id = p.id and i.order_id = p_order_id
     cross join lateral generate_series(1, i.qty)
  ), tries as (
    select generate_series(0, case when count(distinct promo_id) = 2 then min(n) else 0 end) as m from units
  ), grp as (
    select t.m, u.promo_id, (u.n - t.m) / u.qty as sets, u.total, u.c, u.d,
           u.price, u.rn > t.m and u.rn <= t.m + (u.n - t.m) / u.qty * u.qty as in_set, u.rn > t.m as out_mix
      from tries t cross join units u
  ), cost as (
    select m,
           coalesce(sum(price)                    filter (where out_mix and not in_set), 0) + least(sets * total,                coalesce(sum(price)                    filter (where in_set), 0)) as cash,
           coalesce(sum(round(price * (1 + c)))   filter (where out_mix and not in_set), 0) + least(sets * round(total * (1 + c)), coalesce(sum(round(price * (1 + c))) filter (where in_set), 0)) as credit,
           coalesce(sum(round(price * (1 + d)))   filter (where out_mix and not in_set), 0) + least(sets * round(total * (1 + d)), coalesce(sum(round(price * (1 + d))) filter (where in_set), 0)) as debit
      from grp group by m, promo_id, sets, total, c, d
  ), plan as (
    select k.m, sum(k.cash) + k.m * mx.total as cash, sum(k.credit) + k.m * mx.credit as credit, sum(k.debit) + k.m * mx.debit as debit
      from cost k cross join mx group by k.m, mx.total, mx.credit, mx.debit
  )
  select coalesce(min(cash)   - max(cash)   filter (where m = 0), 0) as cash,
         coalesce(min(credit) - max(credit) filter (where m = 0), 0) as credit,
         coalesce(min(debit)  - max(debit)  filter (where m = 0), 0) as debit
    into x from plan;

  update public.orders set
    combo_list = r.combo_list, combo_total = r.combo_total, combo_credit = r.combo_credit, combo_debit = r.combo_debit,
    fixed_list = r.fixed_list, fixed_cash = r.fixed_cash + x.cash, fixed_credit = r.fixed_credit + x.credit, fixed_debit = r.fixed_debit + x.debit
  where id = p_order_id;
end;
$$;
