# NAREL — Base de datos (Supabase)

Todo el esquema vive en `supabase/migrations/` (SQL versionado). No se edita la base a mano desde el dashboard:
cualquier cambio va en una migración nueva.

## Correr en local

Requiere Docker Desktop abierto.

```bash
npm run db:start      # levanta Supabase local + aplica migraciones + seed
npx supabase status   # muestra URL y publishable key → copialas a .env.local
npm run db:reset      # borra todo y vuelve a aplicar migraciones + seed
npm run db:types      # regenera lib/supabase/types.ts después de cambiar el esquema
npm run db:test       # tests de permisos y pedidos (pgTAP, supabase/tests/)
npm run db:lint       # revisa funciones y políticas
npm run db:admin -- admin@narel.local narel-admin-local "Admin local"   # usuario para entrar al panel
npm run db:stop
```

Después de cada `db:reset` hay que volver a crear el admin local (el reset borra los usuarios).
Studio local: http://127.0.0.1:55323 · mails de Auth (invitaciones, reset de clave): http://127.0.0.1:55324

Los puertos locales son **553xx** (API `55321`, DB `55322`, Studio `55323`) para no chocar con otros proyectos.

## Conectar con el proyecto remoto

```bash
npx supabase login                       # con la cuenta de Supabase de NAREL
npx supabase link --project-ref <ref>    # pide la contraseña de la base
npm run db:push                          # aplica migraciones pendientes
npx supabase db push --include-seed      # SOLO la primera vez, para cargar los productos
npm run db:types:remote
```

En el dashboard: **Authentication → Sign In / Providers → desactivar "Allow new users to sign up"**.

Admins del panel (crea el usuario o le cambia la clave, y le da el rol):

```bash
# la secret key: Dashboard → Project Settings → API Keys. Solo en la terminal, nunca en el repo.
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_xxx npm run db:admin -- mail@del-admin.com UnaClaveLarga "Nombre"
```

También se puede invitar desde **Authentication → Users → Invite user** y después darle el rol:

```sql
update public.profiles set role = 'admin' where email = 'mail@del-admin.com';
```

Siempre tiene que quedar al menos un admin activo: la base no deja sacar el rol (ni desactivar) al último.

## Tablas

| Tabla | Para qué |
|---|---|
| `categories` | filtros del catálogo (`slug` = el `Category` del front) |
| `promos` | combos 2x1 (Sector 2x1) |
| `products` | prendas y conjuntos. `price` = lista; `compare_at` = tachado; `active=false` = oculto; `sold_out` = agotado manual |
| `product_media` | fotos (`kind='image'`) y videos (`kind='video'`) por `position` (0 principal, 1 hover) |
| `product_variants` | talles con `stock` (0 = agotado). Agrupados por `group_label` |
| `product_set_items` | prendas que forman un conjunto; `group_label` es el selector ("Campera", "Baggy"). Un conjunto **no** tiene talles propios |
| `store_settings` | una fila: descuento transferencia, días de NUEVO, envío gratis, cuotas, WhatsApp, Instagram, conjunto destacado y drop en video |
| `orders` / `order_items` / `order_item_units` | pedidos, líneas y el talle exacto de cada prenda |
| `profiles` | usuarios del panel; `role` `user` (sin permisos) o `admin` |

Storage: bucket público **`products`**, rutas `products/<slug>/<archivo>`. Solo el admin sube y borra.

## Quién puede qué (RLS)

- **Visitante (anon):** lee categorías, promos, productos, medios, talles y conjuntos **activos**, y `store_settings`. Nada más.
- **Admin:** todo el catálogo y la configuración; ve y edita contacto/envío/notas de los pedidos.
- **Estado, montos y stock de un pedido** no se editan directo: solo por las funciones de abajo.

## Tiempo real

`orders` y `order_items` están publicados en Realtime (solo los admins reciben los cambios, por RLS):

```ts
supabase.channel('pedidos')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (p) => { /* refrescar lista */ })
  .subscribe();
```

## Funciones (RPC)

### `create_order(p_customer, p_items)` — tienda, sin login

```ts
const { data, error } = await supabase.rpc('create_order', {
  p_customer: {
    name: 'Juan', phone: '+54 9 342 555-1234', email: null, notes: null, address: 'Santa Fe',
    payment_method: 'transfer',        // transfer | cash | mercadopago | card
    shipping_method: 'via_cargo',      // correo_argentino | via_cargo | pickup
  },
  p_items: [
    { product_id: '<uuid>', qty: 2, sizes: { Talle: 'M' } },
    { product_id: '<uuid conjunto>', qty: 1, sizes: { Campera: 'L', Baggy: '42' } },
  ],
});
// data: { id, code: 'NRL-0001', total, subtotal_list, subtotal_transfer, free_shipping, items[] }
// error.message ya viene en castellano para mostrar ("De X talle L quedan solo 2").
```

Los precios los calcula la base (mismo redondeo que `transferPrice()`). **No reserva stock**, solo verifica que haya.
`total` es el precio de transferencia si paga por transferencia/efectivo, si no el de lista. El envío se cotiza aparte (`shipping_cost`).

### `update_order_status(p_order_id, p_status)` — solo admin

```
pending   → confirmed (descuenta stock) | cancelled
confirmed → shipped | delivered | cancelled (devuelve stock)
shipped   → delivered
```

Si no hay stock al confirmar, devuelve un error y no cambia nada.

## Consultas útiles para el front / panel

```ts
// catálogo con todo lo que usa ProductCard
supabase.from('products')
  .select('*, category:categories(slug,name), promo:promos(slug), media:product_media(kind,url,position), variants:product_variants(group_label,group_position,size,position,stock), set_items:product_set_items!set_id(group_label,position,item:products!item_id(id,name,variants:product_variants(size,position,stock)))')
  .order('added_at', { ascending: false });

// pedidos para el panel
supabase.from('orders')
  .select('*, items:order_items(*, units:order_item_units(*))')
  .order('created_at', { ascending: false });
```
