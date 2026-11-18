# NAREL — Storefront (Cyber-Goth / Dark Brutalism)

Next.js 14 (App Router) · React 18 · Tailwind CSS 3 · Framer Motion 11 · TypeScript

## Correr

```bash
npm install
npm run dev        # http://localhost:3000
```

## Estructura

```
app/
  layout.tsx          fuentes (UnifrakturMaguntia / Syncopate / Space Grotesk), barra de anuncios, navbar, footer
  template.tsx        transición entre páginas (persiana negra con filo cromado + blur-in)
  page.tsx            Home: Banner 2x1 → Sector 2x1 → Catálogo → Lookbook
  globals.css         .text-chrome, .chrome-border, grano, scanlines
components/
  home/Banner2x1.tsx  HERO de entrada: imagen 2X1, todo el bloque clickeable → scroll suave a #sector-2x1
  home/PromoSector.tsx EL LLAMADOR: 3 combos (2 Baggies $58.000 · 2 Bermudas $40.000 · 2 Boxys $26.000)
  home/Countdown.tsx  urgencia: "termina hoy" (cuenta a medianoche)
  home/Lookbook.tsx   scroll horizontal fijado (sticky)
  product/ProductCard.tsx   doble precio: lista/tarjeta vs. bloque cromado invertido de transferencia
  product/ProductMedia.tsx  foto + hover; slot preparado para visor 3D (Three.js / R3F)
  product/Catalog.tsx filtros con indicador animado (layoutId) + grilla con AnimatePresence
  layout/*            AnnouncementBar (marquee siempre en movimiento), Navbar (se oculta al bajar), Footer
  ui/*                MagneticButton, Tilt (3D + reflejo), Reveal, ChromeText
hooks/useMagnetic.ts  efecto magnético reutilizable
lib/catalog.ts        productos, combos, TRANSFER_DISCOUNT, formatARS, transferPrice
lib/scroll.ts         scroll suave con offset de navbar + evento de llegada
public/images         fotos optimizadas (1600px máx.)
public/brand          narel-mark.png (logo NL recortado, fondo transparente para negro)
```

## Novedades v2

- **Ficha de producto** `/producto/[slug]`: galería con miniaturas y zoom, doble precio, bloque transferencia, medios de pago (Transferencia, Efectivo, Mercado Pago, Visa, Mastercard, Naranja X, Débito), talles, cantidad, carrito, consulta por WhatsApp, envíos y relacionados.
- **Carrito funcional** (`lib/cart.tsx` + `components/cart/CartDrawer.tsx`): se guarda en el navegador, barra de envío gratis, totales lista vs. transferencia y "Finalizar pedido por WhatsApp" con el detalle.
- **Header fijo**: barra de anuncios + navbar siempre visibles.
- **Logo 3D** (`components/brand/Logo3D.tsx`): girando en loop, en navbar y footer, sin librerías.
- **Conjunto destacado** (`components/home/FeaturedSet.tsx`) — se configura con `FEATURED_SET_ID`.
- **Etiquetas automáticas**: NUEVO (prendas con `addedAt` de menos de `NEW_DAYS` días), Conjunto −X%, Entra en 2x1, % OFF transf.
- **WhatsApp** +54 9 3425 90-3077: botón flotante, ficha, carrito, footer. Número en `WHATSAPP_NUMBER`.
- Las tarjetas del Sector 2x1 filtran el catálogo por combo.

## Novedades v3

- **Instagram @narel_local**: ícono en el menú, tarjeta compacta al final de la home (sin feed), link en el footer y en la barra de anuncios. URL en `INSTAGRAM_URL`.
- **Drop destacado en video** (`components/home/VideoDrop.tsx`, `VIDEO_DROP_ID`): sección propia en la home, después del Sector 2x1, con video vertical con marco técnico (sin textos encima), fondo con grilla + halo + haz de luz, y compra directa. No aparece en la grilla del catálogo.
- **Producto con video** (`Zip Pink Dark Moon`): la sección y la ficha reproducen los videos en cadena (`components/ui/VideoCycler.tsx`), con barras de progreso tipo historias. Para sumar videos a cualquier producto: agregá `videos: ['/videos/x.mp4', ...]` y las portadas en `images`.
- Videos optimizados en `public/videos` (sin audio, faststart para que arranquen rápido).

## Cosas para ajustar

- Precio de la Zip Pink Dark Moon (puse $52.000, marcado con TODO).

- `TRANSFER_DISCOUNT` en `lib/catalog.ts` (está en 20%). Cambia la card, el banner y la barra de anuncios.
- Precios de lista: son de ejemplo, reemplazalos por los reales.
- Fotos de **Bermudas** y **Boxys**: no había, puse fotos provisorias (marcadas con `TODO` en `PROMOS`).
- Bermudas y Boxys no tienen productos cargados: el filtro muestra "Próximamente" con botón a WhatsApp.
- Pagos: el checkout es por WhatsApp hasta conectar Mercado Pago.

## Fase 3D (Three.js)

`ProductMedia` ya tiene contenedor con aspect-ratio fijo + `isolate`, y el gesto de `Tilt` imita la rotación de un visor.
Para activar: `npm i three @react-three/fiber @react-three/drei`, crear `ProductModel3D.tsx` y descomentar el
`dynamic(() => import('./ProductModel3D'), { ssr: false })`. Cargar `model3d: '/models/x.glb'` en el producto.

## Rendimiento

- **Probar siempre en modo producción**: `npm run preview` (build + start, accesible desde el celu). `npm run dev` es lento a propósito (compila cada página al vuelo).
- Sin `filter: blur` animado, sin `mix-blend-mode`, sin filtros SVG en vivo: el grano y el fondo desenfocado del hero son imágenes pre-renderizadas.
- Animaciones en loop pausadas fuera de pantalla (`components/perf/OffscreenPauser.tsx`).
- Brillos de las tarjetas sólo al pasar el mouse.
- Logo 3D con capas pre-oscurecidas (sin filtros por frame).
- Videos: no se descargan hasta que están por entrar en pantalla.
- **Modo liviano** automático (≤4 núcleos, ≤4 GB RAM o ahorro de datos): apaga grano, scanlines y brillos en loop.

## Panel del local (`/panel`)

Panel para el dueño, con login. Secciones: **Resumen**, **Pedidos**, **Productos y stock**, **Nuevo producto**, **Importar stock**, **Fotos masivas**, **Secciones**, **Arrepentimientos** y **Configuración**.

- **Contraseña**: `ADMIN_PASSWORD` en `.env.local` (ver `.env.example`). En desarrollo, si no está, es `narel`. En producción es obligatoria.
- **Base de datos**: `data/db.json` (se crea sola la primera vez copiando el catálogo de `lib/catalog.ts`). Las fotos subidas van a `data/uploads` y se sirven en `/media/...`. La carpeta `data/` no se sube a git (tiene datos de clientes): hacé copias desde Configuración → Descargar copia de seguridad.
- Todo el acceso a datos pasa por `lib/db.ts`: para pasar a una base real (Postgres, Supabase…) se reescribe solo ese archivo.
- **Hosting**: como guarda en disco, necesita un servidor con disco persistente (VPS, Railway/Render con volumen). En Vercel los cambios no persisten.
- **Pedidos web**: al tocar "Finalizar pedido por WhatsApp" el carrito registra el pedido (con código) en "Esperando pago". El stock se descuenta al marcarlo **pagado** y vuelve si se cancela.
- **Arrepentimiento**: página pública `/arrepentimiento` (link en el footer, obligatorio por Res. 424/2020). Las solicitudes llegan al panel.
- Stock por talle: si un talle llega a 0 se muestra tachado; si todo llega a 0, "Agotado". Productos sin fotos u ocultos no aparecen en la tienda.
## Base de datos (Supabase)

Esquema, seguridad (RLS), funciones de pedidos y cómo conectarse: ver [`supabase/README.md`](supabase/README.md).
Variables: copiar `.env.example` a `.env.local`.
