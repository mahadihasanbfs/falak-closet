import type { Product } from '@/data/products';

/** Canonical origin. Every absolute URL in metadata, JSON-LD and the sitemap comes from here. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://falakcloset.com').replace(/\/+$/, '');
export const SITE_NAME = 'Falak Closet';
export const SITE_TAGLINE = 'Premium Hijabs for Muslim Women';

/** Make any stored image reference an absolute URL crawlers and social apps can fetch. */
export function absoluteUrl(path: string | undefined | null): string {
  const p = (path || '').trim();
  if (!p) return `${SITE_URL}/Logo.jpg`;
  if (/^https?:\/\//i.test(p)) return p;
  return `${SITE_URL}${p.startsWith('/') ? '' : '/'}${p}`;
}

/**
 * Plain, single-line text for snippets: strips tags, emoji, markdown marks and
 * "*Product Description*"-style headings that admins paste in from chat apps.
 */
export function cleanText(value: string | undefined | null): string {
  return (value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ' ')
    .replace(/\*([^*]{0,60})\*/g, ' ')
    .replace(/[*_#>~`|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

/** Cut at a word boundary so snippets never end mid-word. */
export function truncate(value: string, max = 160): string {
  const t = cleanText(value);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 60)).trim()}…`;
}

export function productPath(slug: string): string {
  return `/product/${slug}`;
}

/**
 * Generated share cards (photo + name + price) live at /og/*. Flip this off to
 * fall back to the plain product photo / brand logo.
 */
export const USE_GENERATED_OG = true;

/** Social-card image for a product (rendered by /og/product/[slug]). */
export function productOgImage(product: Pick<Product, 'slug' | 'images'>, color?: string): { url: string; width?: number; height?: number } {
  if (!USE_GENERATED_OG) return { url: absoluteUrl(product.images?.[0]) };
  const q = color ? `?color=${encodeURIComponent(color)}` : '';
  return { url: `${SITE_URL}/og/product/${encodeURIComponent(product.slug)}${q}`, width: 1200, height: 630 };
}

export const DEFAULT_OG_IMAGE = USE_GENERATED_OG
  ? { url: `${SITE_URL}/og/default`, width: 1200, height: 630 }
  : { url: `${SITE_URL}/Logo.jpg` };

export interface ProductSeo {
  title: string;
  description: string;
  price: number;
  inStock: boolean;
  image: string;
}

/** Search-snippet copy for a product: what it is, what it costs, why buy. */
export function buildProductSeo(product: Product, colorName?: string, priceOverride?: number): ProductSeo {
  const price = priceOverride ?? product.price ?? 0;
  const colorVars = colorName
    ? (product.variations || []).filter((v) => !v.isHidden && v.colorName.toLowerCase() === colorName.toLowerCase())
    : [];
  const stock = colorName && colorVars.length ? colorVars.reduce((n, v) => n + (v.stock ?? 0), 0) : product.stock ?? 0;
  const inStock = stock > 0;
  const others = (product.colors || []).map((c) => c.name).filter((n) => n && n.toLowerCase() !== (colorName || '').toLowerCase());
  const bits = [
    product.material && product.material !== 'N/A' ? product.material : '',
    product.category ? String(product.category) : ''
  ].filter(Boolean);

  const lead = colorName ? `${product.name} in ${colorName}` : product.name;
  let body = cleanText(product.description);
  if (body.toLowerCase().startsWith(product.name.toLowerCase())) body = body.slice(product.name.length).replace(/^[\s.:–-]+/, '');

  const colorLine = colorName
    ? `${inStock ? 'Available' : 'Currently sold out'} in ${colorName}${others.length ? ` and ${others.length} more colour${others.length > 1 ? 's' : ''}` : ''}.`
    : others.length
      ? `Available in ${others.length + 1} colours.`
      : '';
  const facts = `${bits.join(' ')}${bits.length ? '. ' : ''}৳${price}. Cash on delivery across Bangladesh.`;
  const description = truncate([`${lead}.`, colorLine, body, facts].filter(Boolean).join(' '), 200);

  // The colour's own photo when it has one, otherwise the first product photo.
  const colorObj = colorName ? (product.colors || []).find((c) => c.name.toLowerCase() === colorName.toLowerCase()) : undefined;
  const photo =
    colorObj?.images?.[0] ||
    (typeof colorObj?.imageIndex === 'number' ? product.images?.[colorObj.imageIndex] : undefined) ||
    colorVars.find((v) => v.imageUrl)?.imageUrl ||
    product.images?.[0];

  return {
    title: `${product.name}${colorName ? ` – ${colorName}` : ''}`,
    description,
    price,
    inStock,
    image: absoluteUrl(photo)
  };
}

/** Branded share card for a page that has no product photo. `title` is printed on it. */
export function pageOgImage(title?: string): { url: string; width?: number; height?: number } {
  if (!USE_GENERATED_OG) return { url: `${SITE_URL}/Logo.jpg` };
  const q = title ? `?title=${encodeURIComponent(title)}` : '';
  return { url: `${DEFAULT_OG_IMAGE.url}${q}`, width: 1200, height: 630 };
}

interface PageMetaInput {
  /** Without the site suffix; the root template adds " | Falak Closet". */
  title: string;
  description: string;
  /** Canonical path, e.g. "/shipping". */
  path: string;
  /** Text printed on the share card (defaults to the title). */
  cardTitle?: string;
  /** Use a real photo instead of the generated card. */
  image?: string;
  noindex?: boolean;
}

/**
 * One place that builds a page's metadata so every route gets the same
 * complete set: title, description, canonical, Open Graph and Twitter with a
 * real 1200×630 image. Private pages pass `noindex`.
 */
export function pageMetadata({ title, description, path, cardTitle, image, noindex }: PageMetaInput) {
  const img = image ? { url: absoluteUrl(image) } : pageOgImage(cardTitle ?? title);
  const full = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: full,
      description,
      url: path,
      siteName: SITE_NAME,
      images: [{ ...img, alt: title }],
      type: 'website' as const,
      locale: 'en_US'
    },
    twitter: {
      card: 'summary_large_image' as const,
      title: full,
      description,
      images: [{ url: img.url, alt: title }]
    }
  };
}
