import { Product } from '@/data/products';
import type { SiteIdentity } from '@/lib/siteSettings';
import { SITE_URL, SITE_NAME, absoluteUrl, truncate } from '@/lib/seo';

/** Turn "@handle" / digits into a full https URL, else pass through. */
function socialUrl(value: string | undefined, base: string): string | null {
  const v = (value ?? '').trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith('@')) return `${base}/${v.slice(1)}`;
  return `${base}/${v}`;
}

export function getOrganizationSchema(identity?: SiteIdentity) {
  const sameAs = [
    socialUrl(identity?.instagram, 'https://instagram.com'),
    socialUrl(identity?.facebook, 'https://facebook.com'),
    socialUrl(identity?.youtube, 'https://youtube.com'),
  ].filter((v): v is string => Boolean(v));

  // No phone configured → no contactPoint at all. The old hardcoded
  // "+1-800-555-FLK" told crawlers (and customers) to call a number that
  // never existed.
  const phone = identity?.contactPhone?.trim();

  return {
    '@context': 'https://schema.org',
    '@type': ['Organization', 'ClothingStore'],
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/Logo.jpg`,
    image: `${SITE_URL}/Logo.jpg`,
    priceRange: '৳৳',
    currenciesAccepted: 'BDT',
    paymentAccepted: 'Cash on delivery, bKash',
    areaServed: 'BD',
    description: 'Premium hijabs for Muslim women in Bangladesh: silk, chiffon and jersey hijabs in every colour, with cash on delivery.',
    ...(identity?.contactEmail ? { email: identity.contactEmail } : {}),
    ...(identity?.address ? { address: identity.address } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(phone
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: phone,
            contactType: 'customer service',
            areaServed: 'BD',
            availableLanguage: ['Bangla', 'English'],
          },
        }
      : {}),
  };
}

export function getWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: 'en',
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_URL}/shop?q={search_term_string}`,
      'query-input': 'required name=search_term_string'
    }
  };
}

export function getProductSchema(product: Product) {
  const url = `${SITE_URL}/product/${product?.slug}`;
  const images = (product?.images || []).filter(Boolean).map((img) => absoluteUrl(img));
  const approved = (product?.reviewsList || []).filter((r) => r.status !== 'pending');
  const ratingCount = product?.reviewCount && product.reviewCount > 0 ? product.reviewCount : approved.length;
  const ratingValue = product?.rating && product.rating > 0 ? product.rating : approved.length ? approved.reduce((n, r) => n + r.rating, 0) / approved.length : 0;
  const colors = (product?.colors || []).map((c) => c.name).filter(Boolean);
  // One entry per colour: its own photo, price and stock, so search engines
  // (and shopping surfaces) can show the exact shade.
  const variants = (product?.colors || []).map((c) => {
    const vars = (product?.variations || []).filter((v) => !v.isHidden && v.colorName.toLowerCase() === c.name.toLowerCase());
    const stock = vars.length ? vars.reduce((n, v) => n + (v.stock ?? 0), 0) : product?.stock ?? 0;
    const price = vars.map((v) => v.priceOverride || v.price).find((x): x is number => typeof x === 'number' && x > 0) ?? product?.price;
    const img = c.images?.[0] || (typeof c.imageIndex === 'number' ? product?.images?.[c.imageIndex] : undefined) || vars.find((v) => v.imageUrl)?.imageUrl;
    return {
      '@type': 'Product',
      name: `${product?.name} – ${c.name}`,
      color: c.name,
      url: `${url}?color=${encodeURIComponent(c.name)}`,
      sku: `${product?.code || product?.id}-${c.name.replace(/\s+/g, '-').toUpperCase()}`,
      image: absoluteUrl(img || product?.images?.[0]),
      offers: {
        '@type': 'Offer',
        url: `${url}?color=${encodeURIComponent(c.name)}`,
        priceCurrency: 'BDT',
        price,
        availability: stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
      }
    };
  });
  const validUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product?.name,
    url,
    image: images,
    description: truncate(product?.description || `${product?.name} from Falak Closet`, 500),
    sku: product?.code || product?.id,
    mpn: product?.code || undefined,
    category: product?.category ? String(product.category) : undefined,
    material: product?.material && product.material !== 'N/A' ? product.material : undefined,
    color: colors.length ? colors.join(', ') : undefined,
    brand: { '@type': 'Brand', name: SITE_NAME },
    ...(variants.length > 1 ? { hasVariant: variants } : {}),
    offers: {
      '@type': 'Offer',
      url,
      // The store charges in Bangladeshi Taka everywhere (formatCurrency).
      priceCurrency: 'BDT',
      price: product?.price,
      priceValidUntil: validUntil,
      itemCondition: 'https://schema.org/NewCondition',
      availability: product?.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@type': 'Organization', name: SITE_NAME }
    },
    // No reviews, no rating: an invented "1 review" is a spam signal to Google.
    ...(ratingCount > 0 && ratingValue > 0
      ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(ratingValue.toFixed(1)), reviewCount: ratingCount } }
      : {}),
    ...(approved.length > 0
      ? {
          review: approved.slice(0, 5).map((r) => ({
            '@type': 'Review',
            author: { '@type': 'Person', name: r.author },
            reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
            reviewBody: truncate(r.comment, 300)
          }))
        }
      : {})
  };
}

/** A listing page (shop, category) as a schema.org CollectionPage with its first items. */
export function getCollectionSchema(opts: { name: string; description: string; path: string; products: Product[] }) {
  const url = `${SITE_URL}${opts.path}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: opts.name,
    description: opts.description,
    url,
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: opts.products.length,
      itemListElement: opts.products.slice(0, 24).map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${SITE_URL}/product/${p.slug}`,
        name: p.name,
        image: absoluteUrl(p.images?.[0])
      }))
    }
  };
}

export function getBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.url}`
    }))
  };
}

export function getFAQSchema(faqs: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer
      }
    }))
  };
}
