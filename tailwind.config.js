/** @type {import('tailwindcss').Config} */
// NAREL — Cyber-Goth / Dark Brutalism
// Paleta estricta: negro profundo + blanco puro + plata/cromo (siempre vía degradados).
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Fondos (escala de negros para dar profundidad sin salir del negro)
        void: '#000000',      // fondo principal
        ink: '#060606',       // secciones alternas
        carbon: '#0c0c0d',    // tarjetas
        graphite: '#161618',  // hover de superficies
        // Panel del local: grafito oscuro con acentos plateados (primo de la tienda, no igual)
        canvas: '#0d0d0f',  // fondo de página
        surface: '#151518', // tarjetas
        raised: '#1d1d21',  // hover / fondos sutiles
        edge: '#2b2b31',    // bordes
        fg: '#ececee',      // texto
        dim: '#8e8f96',     // texto secundario
        // Texto
        bone: '#ffffff',
        // Plata / cromo — usar como acento, bordes y brillos
        silver: {
          50: '#f7f7f8',
          100: '#ececee',
          200: '#d9d9dd',
          300: '#bfc0c5',
          400: '#a1a3a9',
          500: '#85878e',
          600: '#6a6c72',
          700: '#4e5055',
          800: '#33343a',
          900: '#1d1e21',
        },
      },
      fontFamily: {
        // Letra de marca: títulos, nombres de sección y números grandes de la tienda
        brand: ['var(--font-brand)', 'Russo One', 'sans-serif'],
        // Futurista ancho: precios y números grandes
        sync: ['var(--font-sync)', 'Syncopate', 'sans-serif'],
        // Técnico: cuerpo, labels, UI
        grotesk: ['var(--font-grotesk)', 'Space Grotesk', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // Panel: títulos condensados + etiquetas monoespaciadas
        display: ['var(--font-sync)', 'Syncopate', 'sans-serif'],
        mono: ['var(--font-mono)', 'IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        // regla inversa de tracking: cuanto más chico, más espaciado
        micro: ['10px', { lineHeight: '1.4', letterSpacing: '0.22em' }],
        label: ['12px', { lineHeight: '1.4', letterSpacing: '0.16em' }],
        mega: ['clamp(4rem, 14vw, 13rem)', { lineHeight: '0.85', letterSpacing: '-0.02em' }],
        giant: ['clamp(2.1rem, 5.6vw, 5.2rem)', { lineHeight: '0.95', letterSpacing: '0' }],
      },
      backgroundImage: {
        // Cromo: degradado de bandas duras para simular reflejo metálico
        chrome:
          'linear-gradient(180deg, #ffffff 0%, #d9d9dd 22%, #85878e 46%, #f7f7f8 52%, #a1a3a9 70%, #ececee 100%)',
        'chrome-x':
          'linear-gradient(100deg, #6a6c72 0%, #ececee 18%, #ffffff 30%, #85878e 48%, #d9d9dd 66%, #ffffff 78%, #6a6c72 100%)',
        'chrome-dark':
          'linear-gradient(180deg, #33343a 0%, #1d1e21 45%, #4e5055 52%, #161618 100%)',
        sheen:
          'linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.55) 50%, transparent 70%)',
        'hairline-x':
          'linear-gradient(90deg, transparent, rgba(236,236,238,0.6), transparent)',
        grid:
          'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
      },
      backgroundSize: {
        'chrome-wide': '220% 100%',
        'grid-cell': '48px 48px',
      },
      borderRadius: {
        pill: '50px', // botones / chips (heredado de la guía del txt)
        media: '2px', // brutalism: casi recto en fotos
      },
      boxShadow: {
        'chrome-glow': '0 0 0 1px rgba(236,236,238,0.35), 0 0 40px -8px rgba(236,236,238,0.35)',
        'chrome-inset': 'inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -1px 0 rgba(0,0,0,0.35)',
      },
      transitionTimingFunction: {
        brutal: 'cubic-bezier(0.76, 0, 0.24, 1)',
        silk: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        'chrome-pan': { '0%,100%': { backgroundPosition: '0% 50%' }, '50%': { backgroundPosition: '100% 50%' } },
        sweep: { '0%': { transform: 'translateX(-120%)' }, '60%,100%': { transform: 'translateX(120%)' } },
        flicker: {
          '0%,19%,21%,23%,25%,54%,56%,100%': { opacity: '1' },
          '20%,24%,55%': { opacity: '0.35' },
        },
        scan: { from: { transform: 'translateY(-100%)' }, to: { transform: 'translateY(100%)' } },
        // giro tipo moneda: inclinación fija (sin cabeceo que cambie de golpe) y cada media vuelta
        // arranca y frena suave, así se "lee" el logo de frente y de espaldas
        'logo-spin': {
          '0%': { transform: 'rotateX(6deg) rotateY(0deg)', animationTimingFunction: 'cubic-bezier(0.55, 0, 0.25, 1)' },
          '50%': { transform: 'rotateX(6deg) rotateY(180deg)', animationTimingFunction: 'cubic-bezier(0.55, 0, 0.25, 1)' },
          '100%': { transform: 'rotateX(6deg) rotateY(360deg)' },
        },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        'float-em': { '0%,100%': { transform: 'translateY(0.03em)' }, '50%': { transform: 'translateY(-0.03em)' } },
        // reloj del drop: dígitos en tambor y tirador del cierre
        'drum-in': { from: { transform: 'translateY(100%) rotateX(-80deg)' }, to: { transform: 'none' } },
        'drum-out': { from: { transform: 'none' }, to: { transform: 'translateY(-100%) rotateX(80deg)' } },
        pull: { '0%,100%': { transform: 'rotate(7deg)' }, '50%': { transform: 'rotate(-7deg)' } },
        breathe: { '0%,100%': { transform: 'translateY(-50%) scale(1)', opacity: '0.7' }, '50%': { transform: 'translateY(-50%) scale(1.15)', opacity: '1' } },
        beam: { from: { transform: 'translateX(-60vw) rotate(12deg)' }, to: { transform: 'translateX(160vw) rotate(12deg)' } },
        pulseRing: { '0%': { transform: 'scale(1)', opacity: '0.7' }, '100%': { transform: 'scale(2.2)', opacity: '0' } },
      },
      animation: {
        marquee: 'marquee 28s linear infinite',
        'marquee-fast': 'marquee 20s linear infinite',
        'chrome-pan': 'chrome-pan 6s ease-in-out infinite',
        sweep: 'sweep 3.2s cubic-bezier(0.22,1,0.36,1) infinite',
        flicker: 'flicker 4s linear infinite',
        scan: 'scan 7s linear infinite',
        'logo-spin': 'logo-spin 5s linear infinite',
        float: 'float 3.5s ease-in-out infinite',
        'float-em': 'float-em 3.5s ease-in-out infinite',
        'drum-in': 'drum-in 0.5s cubic-bezier(0.76,0,0.24,1) both',
        'drum-out': 'drum-out 0.5s cubic-bezier(0.76,0,0.24,1) both',
        pull: 'pull 2s ease-in-out infinite',
        breathe: 'breathe 6s ease-in-out infinite',
        beam: 'beam 11s linear infinite',
        'pulse-ring': 'pulseRing 1.6s cubic-bezier(0.22,1,0.36,1) infinite',
      },
    },
  },
  plugins: [],
};
