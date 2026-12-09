import React from 'react';
import { Metadata } from 'next';
import ShopClient from './ShopClient';
import { getProductsSafe } from '@/lib/products';
import { getCollectionSchema, getBreadcrumbSchema } from '@/lib/schema';
import { SITE_NAME, DEFAULT_OG_IMAGE, USE_GENERATED_OG } from '@/lib/seo';

// Dynamic Open Graph & Metadata Generator for Catalog Page
const first = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const sp = await searchParams;

  const category = first(sp.category);
  const occasion = first(sp.occasion);
  const color = first(sp.color);
  const q = first(sp.q);
  const page = Math.max(1, parseInt(String(sp.page ?? '1'), 10) || 1);
  const hasCategory = Boolean(category && category !== 'All');
  const hasOccasion = Boolean(occasion && occasion !== 'All');
  // Anything beyond one category/occasion is a filter combination: useful to
  // shoppers, but thousands of near-duplicate pages to a search engine.
  const filterKeys = ['subCategory', 'work', 'material', 'weather', 'color', 'size', 'price', 'sort', 'wishlist'];
  const hasMinorFilter = filterKeys.some((k) => {
    const v = first(sp[k]);
    return Boolean(v) && v !== 'All' && v !== 'recommended';
  });
  const noindex = Boolean(q) || hasMinorFilter || page > 1 || (hasCategory && hasOccasion);
  const pageSuffix = page > 1 ? ` – Page ${page}` : '';

  let title = 'Shop Premium Hijabs';
  let description =
    'Browse silk, chiffon and jersey hijabs in every colour at Falak Closet. Everyday and party wear, cash on delivery and fast delivery across Bangladesh.';

  if (q) {
    title = `Search results for "${q}"`;
    description = `Modest fashion matching "${q}" at Falak Closet. Handcrafted quality, cash on delivery across Bangladesh.`;
  } else if (hasCategory) {
    title = `${category} Collection`;
    description = `Shop the Falak Closet ${category} collection: handcrafted, premium fabrics, cash on delivery and fast delivery across Bangladesh.`;
  } else if (hasOccasion) {
    title = `${occasion} Hijabs`;
    description = `Hijabs for ${occasion} from Falak Closet: premium fabrics, lovely colours, cash on delivery across Bangladesh.`;
  } else if (color && color !== 'All') {
    title = `${color} Hijabs`;
    description = `Premium ${color} hijabs at Falak Closet. Soft, elegant fabrics, cash on delivery across Bangladesh.`;
  }
  title = `${title}${pageSuffix}`;

  const canonicalPath = hasCategory
    ? `/shop?category=${encodeURIComponent(category!)}`
    : hasOccasion
      ? `/shop?occasion=${encodeURIComponent(occasion!)}`
      : '/shop';

  const cardTitle = hasCategory ? `${category} Collection` : hasOccasion ? `${occasion}` : 'The Collection';
  const image = {
    ...DEFAULT_OG_IMAGE,
    ...(USE_GENERATED_OG ? { url: `${DEFAULT_OG_IMAGE.url}?title=${encodeURIComponent(cardTitle)}` } : {})
  };

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title: `${title} | Falak Closet`,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      images: [{ ...image, alt: title }],
      type: 'website'
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Falak Closet`,
      description,
      images: [image.url]
    }
  };
}

export default async function ShopPage({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const category = first(sp.category);
  const hasCategory = Boolean(category && category !== 'All');

  // Crawlers see the product list in the HTML, not only after hydration.
  const { products } = await getProductsSafe();
  const listed = hasCategory ? products.filter((p) => String(p.category).toLowerCase() === category!.toLowerCase()) : products;

  const path = hasCategory ? `/shop?category=${encodeURIComponent(category!)}` : '/shop';
  const name = hasCategory ? `${category} Collection` : 'Shop all hijabs';
  const collection = getCollectionSchema({
    name,
    description: 'Premium silk, chiffon and jersey hijabs by Falak Closet.',
    path,
    products: listed
  });
  const breadcrumb = getBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Shop', url: '/shop' },
    ...(hasCategory ? [{ name: String(category), url: path }] : [])
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collection) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <ShopClient />
    </>
  );
}
