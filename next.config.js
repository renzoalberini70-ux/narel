/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    // tamaños que realmente usa el sitio (menos variantes = menos trabajo y mejor caché)
    deviceSizes: [420, 640, 828, 1080, 1440, 1920],
    imageSizes: [48, 80, 160, 320],
    minimumCacheTTL: 60 * 60 * 24 * 30,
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
