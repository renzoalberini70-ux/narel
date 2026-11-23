// Fotos subidas desde el panel: Supabase Storage (local o del proyecto remoto)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  images: {
    // solo WebP: AVIF pesa ~40% menos pero tarda ~10x más en generarse la primera vez (foto que tarda en aparecer)
    formats: ['image/webp'],
    // tamaños que realmente usa el sitio (menos variantes = menos trabajo y mejor caché)
    deviceSizes: [420, 640, 828, 1080, 1440, 1920],
    imageSizes: [48, 80, 160, 320],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: supabaseUrl
      ? [{ protocol: supabaseUrl.protocol.replace(':', ''), hostname: supabaseUrl.hostname, port: supabaseUrl.port, pathname: '/storage/v1/object/public/**' }]
      : [],
  },
  // importa sólo lo que se usa de framer-motion (bundle más chico)
  experimental: { optimizePackageImports: ['framer-motion'] },
  async headers() {
    return [
      {
        source: '/:dir(videos|images|brand|pay)/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};
