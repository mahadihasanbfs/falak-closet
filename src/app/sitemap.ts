import { MetadataRoute } from 'next';
import { getProductSlugs, getProductsSafe } from '@/lib/products';
import { SITE_URL } from '@/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;

  // Real slugs from the database — never demo data, never URLs that 404.
  let productUrls: MetadataRoute.Sitemap = [];
  let latest = new Date();
  try {
    const slugs = await getProductSlugs();
    productUrls = slugs.map(({ slug, updatedAt }) => ({
      url: `${baseUrl}/product/${slug}`,
      lastModified: new Date(updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8
    }));
    const times = slugs.map((s) => new Date(s.updatedAt).getTime()).filter(Number.isFinite);
    if (times.length) latest = new Date(Math.max(...times));
  } catch (err) {
    // A sitemap missing its product URLs still beats a 500 that tells crawlers
    // the whole site is broken.
    console.error('[sitemap] could not list product slugs:', err);
  }

  // Category collections are real, indexable landing pages.
  let categoryUrls: MetadataRoute.Sitemap = [];
  try {
    const { products } = await getProductsSafe();
    const names = [...new Set(products.map((p) => String(p.category || '').trim()).filter(Boolean))];
    categoryUrls = names.map((name) => ({
      url: `${baseUrl}/shop?category=${encodeURIComponent(name)}`,
      lastModified: latest,
      changeFrequency: 'weekly' as const,
      priority: 0.85
    }));
  } catch {
    // optional
  }

  // Only pages meant to be found. Cart, checkout, account and order tracking
  // are private (and disallowed in robots.txt).
  const pages: { route: string; priority: number; changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly' }[] = [
    { route: '', priority: 1.0, changeFrequency: 'daily' },
    { route: '/shop', priority: 0.95, changeFrequency: 'daily' },
    { route: '/live-promotions', priority: 0.7, changeFrequency: 'daily' },
    { route: '/how-to-order', priority: 0.5, changeFrequency: 'monthly' },
    { route: '/shipping', priority: 0.4, changeFrequency: 'monthly' },
    { route: '/returns', priority: 0.4, changeFrequency: 'monthly' },
    { route: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
    { route: '/terms', priority: 0.2, changeFrequency: 'yearly' }
  ];
  const staticPages = pages.map(({ route, priority, changeFrequency }) => ({
    url: `${baseUrl}${route}`,
    lastModified: route === '' || route === '/shop' ? latest : undefined,
    changeFrequency,
    priority
  }));

  return [...staticPages, ...categoryUrls, ...productUrls];
}
