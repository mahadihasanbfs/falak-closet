import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/og/', '/api/images/'],
        // Private, transactional and admin areas; filter/search/sort URLs are
        // thin duplicates of the shop page and waste crawl budget.
        disallow: [
          '/admin',
          '/api/',
          '/checkout',
          '/cart',
          '/account',
          '/track',
          '/landing/',
          '/*?q=',
          '/*?*sort=',
          '/*?*page=',
          '/*?*wishlist=',
          // Every filter combination is a fresh server render; keep bots off them.
          '/shop?*color=',
          '/shop?*size=',
          '/shop?*price=',
          '/shop?*work=',
          '/shop?*material=',
          '/shop?*weather=',
          '/shop?*subCategory='
        ]
      }
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL
  };
}
