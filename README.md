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

## Cosas para ajustar

- `TRANSFER_DISCOUNT` en `lib/catalog.ts` (está en 20%). Cambia la card, el banner y la barra de anuncios.
- Precios de lista: son de ejemplo, reemplazalos por los reales.
- Fotos de **Bermudas** y **Boxys**: no había, puse fotos provisorias (marcadas con `TODO` en `PROMOS`).
- Los `href` de los combos apuntan a `/catalogo?combo=...` — falta crear esa ruta o cambiarla.

## Fase 3D (Three.js)

`ProductMedia` ya tiene contenedor con aspect-ratio fijo + `isolate`, y el gesto de `Tilt` imita la rotación de un visor.
Para activar: `npm i three @react-three/fiber @react-three/drei`, crear `ProductModel3D.tsx` y descomentar el
`dynamic(() => import('./ProductModel3D'), { ssr: false })`. Cargar `model3d: '/models/x.glb'` en el producto.
