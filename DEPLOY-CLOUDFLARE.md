# Publicar la tienda en Cloudflare

La tienda corre en **Cloudflare Workers** con el adaptador **OpenNext** (`@opennextjs/cloudflare`).
Todo entra en el **plan gratuito** de Cloudflare, sin tarjeta:

| Qué | Servicio de Cloudflare | Configuración |
|---|---|---|
| La tienda, el panel y la API | Worker `narel-tienda` | `wrangler.jsonc` |
| Fotos y archivos de `public/` | Static Assets | `wrangler.jsonc` → `assets` |
| Caché de páginas y datos | KV | `open-next.config.ts` |
| Invalidación cuando el panel guarda | D1 (`narel-cache-tags`) | `open-next.config.ts` |
| Regeneración de páginas vencidas | Durable Object | `wrangler.jsonc` |
| Imágenes de `next/image` | Cloudflare Images (5.000 transformaciones únicas gratis por mes) | `wrangler.jsonc` → `images` |

La base de datos sigue siendo **Supabase** (proyecto NAREL, producción).

## Comandos

```bash
npm run cf:preview   # compila y corre la tienda en la compu como en Cloudflare (contra Supabase LOCAL), en http://localhost:8787
npm run cf:deploy    # compila con los datos de PRODUCCIÓN (.env.cloudflare) y publica en Cloudflare
```

> Los dos reescriben la carpeta `.next`. Para volver a la tienda local de siempre (`npx next start`), correr antes `npm run build`.
>
> OpenNext avisa que en Windows no es 100% compatible. Si algún build falla de forma rara, repetirlo desde WSL.

---

## 1. Antes de la primera publicación (una sola vez)

### 1.1 Base de producción al día

La web necesita todas las migraciones aplicadas en Supabase de producción (incluida la de pagos `20261201120000_payment_gateway.sql`):

```bash
npx supabase migration list --remote   # la columna "remote" no tiene que tener huecos
npm run db:push                        # aplica las que falten (coordinarlo antes)
```

### 1.2 Entrar a Cloudflare desde la compu

```bash
npx wrangler login       # abre el navegador para autorizar
npx wrangler whoami      # muestra la cuenta
```

### 1.3 Crear la caché (KV) y la base de invalidaciones (D1)

```bash
npx wrangler kv namespace create narel-cache
npx wrangler d1 create narel-cache-tags
```

Cada comando muestra un id: pegarlos en `wrangler.jsonc` en lugar de `COMPLETAR_ID_KV` y `COMPLETAR_ID_D1`.
La tabla de D1 la crea sola la primera publicación.

### 1.4 Secretos del worker

Nunca van en el repo ni en `.env.cloudflare`. Se cargan una vez por secreto y quedan guardados en Cloudflare:

```bash
npx wrangler secret put SITE_URL            # https://narel-tienda.<subdominio>.workers.dev (después, el dominio propio)
```

Cuando estén las credenciales de Mercado Pago (ver punto 4):

```bash
npx wrangler secret put MP_ACCESS_TOKEN
npx wrangler secret put MP_WEBHOOK_SECRET
npx wrangler secret put PAYMENTS_KEY        # la genera: npm run pay:key -- --remote
```

## 2. Publicar

```bash
npm run cf:deploy
```

Al terminar muestra la dirección: `https://narel-tienda.<subdominio>.workers.dev`. Revisar:

- el inicio, un producto, el carrito y un pedido por transferencia
- entrar al panel, cambiar algo (por ejemplo un precio) y ver que la tienda lo muestra al recargar
- los logs en Cloudflare → Workers & Pages → narel-tienda → Logs

Para cada actualización de la web: `git pull` y `npm run cf:deploy`.

## 3. Dominio propio (nic.ar → Cloudflare)

1. **Agregar el dominio en Cloudflare**: panel de Cloudflare → *Add a domain* → escribir el dominio (por ejemplo `narel.com.ar`) → plan **Free**.
   Cloudflare muestra **dos nameservers**, del estilo `xxxx.ns.cloudflare.com` y `yyyy.ns.cloudflare.com`.
2. **Delegar en nic.ar** (lo hace el titular del dominio, con su clave fiscal):
   [nic.ar](https://nic.ar) → *Mis dominios* → el dominio → **Delegar** → borrar las delegaciones que haya y cargar los dos nameservers de Cloudflare como *host* (sin IP) → confirmar.
3. **Esperar**: puede tardar de minutos a 24-48 h. Cloudflare manda un mail y el dominio pasa a **Active**.
4. **Conectar el dominio a la tienda**:
   - en `wrangler.jsonc`, descomentar el bloque `routes` y poner el dominio (con y sin `www`)
   - en `.env.cloudflare`, poner `NEXT_PUBLIC_SITE_URL=https://DOMINIO.com.ar`
   - actualizar el secreto: `npx wrangler secret put SITE_URL` → `https://DOMINIO.com.ar`
   - `npm run cf:deploy` (Cloudflare crea solo los registros DNS y el certificado HTTPS)
5. Si el cliente usa mails con el dominio (por ejemplo `hola@DOMINIO.com.ar`), cargar sus registros **MX** en Cloudflare → DNS **antes** de delegar, para que el correo no se corte.

## 4. Mercado Pago (cuando estén las credenciales)

1. Cargar los tres secretos del punto 1.4 (`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `PAYMENTS_KEY`).
2. En Mercado Pago → *Tus integraciones* → la aplicación → **Webhooks**: evento **Pagos**, URL
   `https://DOMINIO.com.ar/api/pagos/mercadopago/webhook` (o la de workers.dev mientras no haya dominio).
3. `npm run cf:deploy`.
4. Probar primero con credenciales de prueba (`TEST-…`) y después pasar a las reales.

Sin estas credenciales la tienda funciona igual: los pedidos con tarjeta, Mercado Pago o efectivo se registran y el cliente coordina el pago por WhatsApp.

## 5. Acceso para el equipo

Para que otra persona pueda publicar: Cloudflare → *Manage account* → *Members* → invitarla con el rol **Workers Admin** (o Super Administrator).
Después hace `npx wrangler login` con su cuenta y ya puede usar `npm run cf:deploy`.
