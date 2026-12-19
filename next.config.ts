import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Admin screens must never appear in search results, even if linked from elsewhere.
  async headers() {
    return [{ source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] }];
  },
  // Keeps the product page static while "?color=" links still get their own preview.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/product/:slug',
          has: [{ type: 'query', key: 'color', value: '(?<color>[^/]+)' }],
          destination: '/product/:slug/c/:color'
        }
      ],
      afterFiles: [],
      fallback: []
    };
  },
  images: {
    // No Vercel Image Optimization (free plan quota): see src/lib/imageLoader.ts.
    loader: 'custom',
    loaderFile: './src/lib/imageLoader.ts',
    // Few widths = few variants to resize and cache.
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [64, 128, 256, 384]
  }
};

export default nextConfig;
