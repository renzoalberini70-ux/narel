-- ─────────────────────────────────────────────────────────────
-- NAREL — Pasarela de pago (el pedido se paga en la web, ya no por WhatsApp)
--
-- Medios:
--   transferencia → al confirmar se le muestran el alias / CBU (store_settings.transfer_info) y
--                   puede subir el comprobante (bucket privado "receipts"). El local lo marca pagado.
--   tarjeta       → Mercado Pago Checkout Pro solo con tarjetas (crédito / débito / prepagas, todas).
--   mercadopago   → Mercado Pago Checkout Pro con todo (dinero en cuenta, tarjetas guardadas, cuotas).
--   efectivo      → Mercado Pago Checkout Pro con cupón de Pago Fácil / Rapipago (y dinero en cuenta).
--
-- Mercado Pago avisa al servidor (webhook) → el servidor consulta el pago en la API de Mercado Pago
-- (fuente de verdad) → llama a gateway_record_payment() con la clave privada del servidor.
-- Si el pago está aprobado y cubre el total, el pedido pasa solo a "pagado" (y se descuenta el stock).
--
-- No hace falta la service_role key: las funciones del servidor piden una clave propia
-- (PAYMENTS_KEY en el .env del servidor) cuyo hash vive en payment_gateway_keys.
-- ─────────────────────────────────────────────────────────────

-- ── datos de pago en el pedido ──────────────────────────────
alter table public.orders
  add column receipt_path     text not null default '' check (length(receipt_path) <= 200),
  add column receipt_at       timestamptz,
  add column paid_at          timestamptz,
  add column mp_preference_id text not null default '' check (length(mp_preference_id) <= 120);
comment on column public.orders.receipt_path     is 'Comprobante de transferencia que subió el cliente (bucket receipts).';
comment on column public.orders.mp_preference_id is 'Último link de pago (preferencia) generado en Mercado Pago.';

-- ── pagos de la pasarela ────────────────────────────────────
create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  provider      text not null default 'mercadopago' check (provider in ('mercadopago')),
  provider_id   text not null check (length(provider_id) between 1 and 60),
  status        text not null check (status in ('pending', 'approved', 'authorized', 'in_process', 'in_mediation',
                                                'rejected', 'cancelled', 'refunded', 'charged_back')),
  status_detail text not null default '' check (length(status_detail) <= 80),
  method        text not null default '' check (length(method) <= 40),   -- visa, master, naranja, rapipago, pagofacil, account_money…
  type          text not null default '' check (length(type) <= 40),     -- credit_card, debit_card, prepaid_card, ticket, account_money…
  installments  integer not null default 1 check (installments between 1 and 72),
  amount        numeric(12,2) not null default 0 check (amount >= 0),
  ticket_url    text not null default '' check (length(ticket_url) <= 500), -- cupón de Pago Fácil / Rapipago
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (provider, provider_id)
);
create index payments_order_idx on public.payments (order_id, created_at desc);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
create policy "Pagos: admin ve" on public.payments
  for select to authenticated
  using ((select public.is_admin()));

-- ── clave del servidor ──────────────────────────────────────
-- Una sola fila con el sha256 de PAYMENTS_KEY. Nadie la puede leer desde la API.
create table public.payment_gateway_keys (
  id         boolean primary key default true check (id),
  key_hash   text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now()
);
alter table public.payment_gateway_keys enable row level security;
revoke all on public.payment_gateway_keys from anon, authenticated;

create or replace function public.require_gateway_key(p_key text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_key is null or length(p_key) < 32 or not exists (
    select 1 from public.payment_gateway_keys
     where key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex')
  ) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
end;
$$;

-- ═════════════════════════════════════════════════════════════
-- Tienda (sin login)
-- ═════════════════════════════════════════════════════════════

-- web_order_status(p_code) — página /pedido/<código> que ve el cliente después de comprar.
-- Solo pedidos web. Sin teléfono, email ni dirección: el código alcanza para ver el estado,
-- no para sacar datos personales. Los datos para transferir solo mientras se esperan.
create or replace function public.web_order_status(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_pay   public.payments;
  v_info  text;
begin
  select * into v_order from public.orders where code = upper(btrim(coalesce(p_code, ''))) and origin = 'web';
  if not found then
    return null;
  end if;

  select * into v_pay from public.payments where order_id = v_order.id
   order by (status = 'approved') desc, updated_at desc limit 1;

  if v_order.payment_method = 'transferencia' and v_order.status = 'esperando_pago' then
    select transfer_info into v_info from public.store_settings where id;
  end if;

  return jsonb_build_object(
    'code',          v_order.code,
    'status',        v_order.status,
    'paymentMethod', v_order.payment_method,
    'createdAt',     v_order.created_at,
    'paidAt',        v_order.paid_at,
    'firstName',     split_part(v_order.customer_name, ' ', 1),
    'subtotal',      v_order.subtotal,
    'discount',      round(v_order.subtotal * v_order.discount_pct / 100) * 100 + v_order.extra_discount,
    'shippingCost',  v_order.shipping_cost,
    'shippingLabel', v_order.shipping_method_label,
    'pickup',        v_order.shipping_pickup,
    'tracking',      v_order.tracking,
    'total',         v_order.total,
    'transferInfo',  coalesce(v_info, ''),
    'receipt',       v_order.receipt_path <> '',
    'payment',       case when v_pay.id is null then null else jsonb_build_object(
                       'status',       v_pay.status,
                       'statusDetail', v_pay.status_detail,
                       'method',       v_pay.method,
                       'type',         v_pay.type,
                       'installments', v_pay.installments,
                       'ticketUrl',    v_pay.ticket_url) end,
    'items',         coalesce((select jsonb_agg(jsonb_build_object(
                       'name', i.name, 'variant', i.variant, 'image', i.image,
                       'size', i.size_label, 'qty', i.qty, 'unitPrice', i.unit_price) order by i.position)
                       from public.order_items i where i.order_id = v_order.id), '[]'::jsonb)
  );
end;
$$;

-- ── comprobante de transferencia ────────────────────────────
-- Bucket privado: el cliente sube a receipts/<código>/<archivo>, solo el admin lo puede ver.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts', 'receipts', false,
  8388608, -- 8 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
)
on conflict (id) do nothing;

-- ¿Se puede subir este archivo? Pedido web por transferencia esperando pago, hasta 5 archivos.
create or replace function public.receipt_upload_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_name ~ '^[A-Z2-9]{8}/[A-Za-z0-9._-]{1,80}$'
     and exists (select 1 from public.orders o
                  where o.code = split_part(p_name, '/', 1)
                    and o.origin = 'web'
                    and o.status = 'esperando_pago'
                    and o.payment_method = 'transferencia')
     and (select count(*) from storage.objects s
           where s.bucket_id = 'receipts' and split_part(s.name, '/', 1) = split_part(p_name, '/', 1)) < 5;
$$;
revoke execute on function public.receipt_upload_allowed(text) from public;
grant  execute on function public.receipt_upload_allowed(text) to anon, authenticated;

create policy "Storage receipts: el cliente sube su comprobante" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'receipts' and public.receipt_upload_allowed(name));

create policy "Storage receipts: admin ve" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (select public.is_admin()));

create policy "Storage receipts: admin borra" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and (select public.is_admin()));

-- attach_transfer_receipt(p_code, p_path) — después de subir el archivo, lo engancha al pedido.
create or replace function public.attach_transfer_receipt(p_code text, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders
   where code = p_code and origin = 'web' and status = 'esperando_pago' and payment_method = 'transferencia'
   for update;
  if not found then
    raise exception 'Este pedido ya no está esperando una transferencia';
  end if;
  if p_path is null or split_part(p_path, '/', 1) <> p_code
     or not exists (select 1 from storage.objects where bucket_id = 'receipts' and name = p_path) then
    raise exception 'No encontramos el archivo, probá subirlo de nuevo';
  end if;
  update public.orders set receipt_path = p_path, receipt_at = now() where id = v_order.id;
  perform public.order_log(v_order.id, 'El cliente subió el comprobante de transferencia');
end;
$$;

-- ═════════════════════════════════════════════════════════════
-- Servidor (con PAYMENTS_KEY)
-- ═════════════════════════════════════════════════════════════

-- gateway_order(p_key, p_code) — lo que necesita el servidor para armar el link de pago.
create or replace function public.gateway_order(p_key text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  perform public.require_gateway_key(p_key);
  select * into v_order from public.orders where code = p_code and origin = 'web';
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'code',          v_order.code,
    'status',        v_order.status,
    'paymentMethod', v_order.payment_method,
    'total',         v_order.total,
    'name',          v_order.customer_name,
    'email',         v_order.customer_email,
    'phone',         v_order.customer_phone,
    'dni',           v_order.customer_dni,
    'items',         coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size_label, 'qty', i.qty) order by i.position)
                       from public.order_items i where i.order_id = v_order.id), '[]'::jsonb)
  );
end;
$$;

create or replace function public.gateway_set_preference(p_key text, p_code text, p_preference_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.require_gateway_key(p_key);
  update public.orders set mp_preference_id = left(coalesce(p_preference_id, ''), 120)
   where code = p_code and origin = 'web' returning id into v_id;
  if v_id is null then
    raise exception 'El pedido no existe';
  end if;
  perform public.order_log(v_id, 'Se generó el link de pago de Mercado Pago');
end;
$$;

create or replace function public.payment_status_label(p_status text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 'approved'     then 'aprobado'
    when 'authorized'   then 'autorizado'
    when 'pending'      then 'pendiente'
    when 'in_process'   then 'en revisión'
    when 'in_mediation' then 'en disputa'
    when 'rejected'     then 'rechazado'
    when 'cancelled'    then 'cancelado'
    when 'refunded'     then 'devuelto'
    when 'charged_back' then 'contracargo'
    else p_status
  end;
$$;

-- gateway_record_payment(p_key, p) — estado de un pago tal como lo informa la API de Mercado Pago.
-- p: { orderCode, providerId, status, statusDetail?, method?, type?, installments?, amount, ticketUrl? }
-- Idempotente: Mercado Pago avisa varias veces el mismo pago.
-- Devuelve el estado del pedido después de aplicarlo.
create or replace function public.gateway_record_payment(p_key text, p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order  public.orders;
  v_old    public.payments;
  v_status text := coalesce(p ->> 'status', '');
  v_amount numeric := round(coalesce(nullif(p ->> 'amount', '')::numeric, 0), 2);
  v_pid    text := btrim(coalesce(p ->> 'providerId', ''));
  v_desc   text;
begin
  perform public.require_gateway_key(p_key);

  select * into v_order from public.orders where code = p ->> 'orderCode' and origin = 'web' for update;
  if not found then
    raise exception 'El pedido no existe';
  end if;

  select * into v_old from public.payments where provider = 'mercadopago' and provider_id = v_pid;

  insert into public.payments as pay (order_id, provider, provider_id, status, status_detail, method, type, installments, amount, ticket_url)
  values (
    v_order.id, 'mercadopago', v_pid, v_status,
    left(coalesce(p ->> 'statusDetail', ''), 80),
    left(coalesce(p ->> 'method', ''), 40),
    left(coalesce(p ->> 'type', ''), 40),
    greatest(1, least(72, coalesce(nullif(p ->> 'installments', '')::integer, 1))),
    v_amount,
    left(coalesce(p ->> 'ticketUrl', ''), 500)
  )
  on conflict (provider, provider_id) do update set
    status        = excluded.status,
    status_detail = excluded.status_detail,
    method        = excluded.method,
    type          = excluded.type,
    installments  = excluded.installments,
    amount        = excluded.amount,
    ticket_url    = case when excluded.ticket_url <> '' then excluded.ticket_url else pay.ticket_url end
  where pay.order_id = v_order.id;

  if not found then
    raise exception 'El pago pertenece a otro pedido';
  end if;

  -- solo se anota en el historial cuando el estado cambia
  if v_old.id is null or v_old.status <> v_status then
    v_desc := format('Mercado Pago: pago #%s %s', v_pid, public.payment_status_label(v_status))
      || coalesce(' · ' || nullif(p ->> 'method', ''), '')
      || case when coalesce(nullif(p ->> 'installments', '')::integer, 1) > 1 then format(' en %s cuotas', p ->> 'installments') else '' end
      || format(' · $%s', to_char(v_amount, 'FM999G999G990'));

    if v_status = 'approved' then
      if v_order.status = 'esperando_pago' and v_amount + 1 >= v_order.total then
        perform public.order_log(v_order.id, v_desc);
        update public.orders set paid_at = now() where id = v_order.id;
        perform public.order_change_status(v_order.id, 'pagado', 'pago acreditado por Mercado Pago');
      elsif v_order.status = 'esperando_pago' then
        perform public.order_log(v_order.id, v_desc);
        perform public.order_log(v_order.id, format('⚠ El pago ($%s) no cubre el total del pedido ($%s): revisalo antes de marcarlo pagado',
          to_char(v_amount, 'FM999G999G990'), to_char(v_order.total, 'FM999G999G990')));
      elsif v_order.status = 'cancelado' then
        perform public.order_log(v_order.id, v_desc);
        perform public.order_log(v_order.id, '⚠ Entró un pago aprobado en un pedido cancelado: reactivalo o devolvé el dinero desde Mercado Pago');
      else
        perform public.order_log(v_order.id, v_desc);
      end if;
    elsif v_status in ('refunded', 'charged_back') then
      perform public.order_log(v_order.id, '⚠ ' || v_desc || ' — revisá el pedido (el estado no se cambió solo)');
    else
      perform public.order_log(v_order.id, v_desc);
    end if;
  end if;

  select status::text into v_status from public.orders where id = v_order.id;
  return v_status;
end;
$$;

-- ── permisos ────────────────────────────────────────────────
revoke execute on function public.require_gateway_key(text)                  from public, anon, authenticated;
revoke execute on function public.payment_status_label(text)                 from public, anon, authenticated;

revoke execute on function public.web_order_status(text)                     from public;
grant  execute on function public.web_order_status(text)                     to anon, authenticated;
revoke execute on function public.attach_transfer_receipt(text, text)        from public;
grant  execute on function public.attach_transfer_receipt(text, text)        to anon, authenticated;

-- las del servidor se pueden llamar con la publishable key, pero sin PAYMENTS_KEY no hacen nada
revoke execute on function public.gateway_order(text, text)                  from public;
grant  execute on function public.gateway_order(text, text)                  to anon, authenticated;
revoke execute on function public.gateway_set_preference(text, text, text)   from public;
grant  execute on function public.gateway_set_preference(text, text, text)   to anon, authenticated;
revoke execute on function public.gateway_record_payment(text, jsonb)        from public;
grant  execute on function public.gateway_record_payment(text, jsonb)        to anon, authenticated;
