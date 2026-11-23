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

## Proyecto real (producción)

- Proyecto **NAREL**, ref `molcrxevwbpwargjynob`, región **São Paulo** (`sa-east-1`).
- URL de la API: `https://molcrxevwbpwargjynob.supabase.co` · la publishable key está en Project Settings → API Keys.
- Ya tiene aplicadas todas las migraciones y el seed, y el registro público apagado.

```bash
npx supabase login                                    # con la cuenta de Supabase de NAREL (una vez por compu)
npx supabase link --project-ref molcrxevwbpwargjynob  # una vez por compu; pide la contraseña de la base
npx supabase migration list --remote                  # qué migraciones faltan en producción
npm run db:push                                       # aplica las migraciones nuevas (pide la contraseña de la base)
```

- Sin `--remote`, los comandos de la CLI apuntan a la base **local**.
- **Nunca** volver a correr el seed en producción (`--include-seed`): ya se cargó y pisaría el catálogo.
- Las migraciones ya aplicadas no se editan: cada cambio va en una migración nueva (`npx supabase migration new nombre`).
- El registro público tiene que quedar apagado (Authentication → Sign In / Providers → "Allow new users to sign up").

Admins del panel en producción (crea el usuario o le cambia la clave, y le da el rol):

```bash
npm run db:admin:remote -- mail@del-admin.com "Nombre"   # pide la contraseña oculta, dos veces
```

Siempre tiene que quedar al menos un admin activo: la base no deja sacar el rol (ni desactivar) al último.

## Tablas

| Tabla | Para qué |
|---|---|
| `categories` | filtros del catálogo (`slug` = id de categoría del panel). `active=false` oculta la categoría y sus productos; `default_sizes` = talles que propone el panel |
| `promos` | combos 2x1 (Sector 2x1) |
| `products` | prendas y conjuntos. `price` = lista; `compare_at` = tachado; `active=false` = oculto; `cost` y `sku` solo los ve el panel |
| `product_media` | fotos (`kind='image'`) y videos (`kind='video'`) por `position` (0 principal, 1 hover) |
| `product_variants` | talles con `stock` (0 = agotado). Agrupados por `group_label` |
| `product_set_items` | prendas que forman un conjunto; `group_label` es el selector ("Campera", "Baggy"). Un conjunto **no** tiene talles propios: usa el stock de sus prendas |
| `store_settings` | una fila: descuento, envío gratis, cuotas, WhatsApp, Instagram, anuncios, medios de envío con precio, secciones de la home, destacados. `transfer_info` (alias/CBU) y `owner_name` son privados |
| `orders` / `order_items` / `order_item_units` | pedidos, renglones y el talle exacto que mueve cada renglón (un conjunto: uno por prenda) |
| `order_events` | historial de cada pedido, con quién hizo cada cambio |
| `return_requests` / `return_events` | arrepentimientos (Res. 424/2020) y su historial |
| `profiles` | usuarios del panel; `role` `user` (sin permisos) o `admin` |

Storage: bucket público **`products`**, rutas `products/<producto>/<archivo>`. Solo el admin sube y borra.

## Quién puede qué (RLS)

- **Visitante (anon):** lee el catálogo activo y la configuración pública (sin costo, SKU ni alias/CBU). Crea pedidos web y arrepentimientos solo con las funciones de abajo.
- **Admin:** todo el catálogo y la configuración, pedidos y arrepentimientos.
- **Renglones, montos, estado y stock de un pedido** no se editan directo: solo con las funciones `admin_*`. Directo solo la nota interna, y borrar pedidos cancelados.

## Funciones (RPC)

### Tienda (sin login)

| Función | Qué hace |
|---|---|
| `create_web_order(p_code, p_items)` | carrito → WhatsApp. `p_code`: 8 letras/números que arma el navegador. `p_items`: `[{ productId, size: "M" | "Campera L / Baggy 42", qty }]`. Precios de la base, rechaza talles sin stock, no duplica si se reintenta |
| `create_return(p)` | formulario de arrepentimiento: `{ name, email, phone, dni, orderCode?, purchaseDate?, reason? }` → devuelve el código |

### Panel (solo admin)

| Función | Qué hace |
|---|---|
| `admin_save_product(p)` | alta / edición con fotos, talles, stock y prendas del conjunto, todo junto |
| `admin_save_products(p_list)` | varios de una vez (importar stock): si uno falla no se guarda ninguno |
| `admin_update_stock(p_product_id, p_stock)` | stock `{ "Talle|M": 3 }`; en un conjunto, `"Campera|L"` cambia el de la campera |
| `admin_set_product_images(id, urls, 'replace'|'append')` | fotos masivas |
| `admin_delete_product(id)` | no deja borrar una prenda que está en un conjunto |
| `admin_move_category(slug, ±1)` | orden de categorías |
| `admin_save_order(p_id, p)` | crea (`p_id` null) o edita un pedido; si ya estaba pagado y cambian las prendas, mueve la diferencia de stock |
| `admin_set_order_status(id, status, tracking?)` | estados del local; descuenta al pasar a pagado/despachado/entregado y devuelve al volver o cancelar |
| `admin_set_order_payment(id, method)` | medio de pago (transferencia/efectivo aplican el descuento) |
| `admin_set_return_status(id, status)` | estado de un arrepentimiento |

Totales de un pedido: `subtotal − redondeo a $100 de (subtotal × descuento) − descuento manual + envío`.

## Tiempo real

`orders` y `return_requests` están publicados en Realtime (solo los admins reciben los cambios, por RLS), por si el panel quiere avisar de pedidos nuevos sin recargar:

```ts
supabase.channel('pedidos')
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, () => router.refresh())
  .subscribe();
```

## Tests

`npm run db:test` corre `supabase/tests/database/`: permisos, pedidos (web, manual, estados y stock) y catálogo del panel.
