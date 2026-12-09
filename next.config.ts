import type { NextConfig } from 'next';

// Uploads are saved with a full URL (https://<site>/api/images/<id>), so the
// image optimizer must trust our own site hosts. Only the image route is allowed.
const isDev = process.env.NODE_ENV !== 'production';
const siteHosts = new Set<string>(['falakcloset.com', 'www.falakcloset.com']);
try {
  if (process.env.NEXT_PUBLIC_SITE_URL) siteHosts.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname);
} catch {
  // ignore malformed NEXT_PUBLIC_SITE_URL
}
const ownImagePatterns = [...siteHosts]
  .filter((h) => h !== 'localhost')
  .map((hostname) => ({ protocol: 'https' as const, hostname, port: '', pathname: '/api/images/**' }));

const nextConfig: NextConfig = {
  // Admin screens must never appear in search results, even if linked from elsewhere.
  async headers() {
    return [{ source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] }];
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 75, 85],
    // Dev only: lets the optimizer fetch http://localhost uploads (blocked as a private IP otherwise).
    ...(isDev ? { dangerouslyAllowLocalIP: true } : {}),
    minimumCacheTTL: 31536000,
    // DB-backed uploads served from /api/images/<id>
    localPatterns: [{ pathname: '/api/images/**' }, { pathname: '/**', search: '' }],
    remotePatterns: [
      ...ownImagePatterns,
      ...(isDev ? [{ protocol: 'http' as const, hostname: 'localhost', pathname: '/api/images/**' }] : []),
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**'
      },
      // Cloudinary is the project's primary image host (uploads via /api/upload).
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**'
      }
    ]
  }
};

export default nextConfig;
