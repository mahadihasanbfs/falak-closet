import React, { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductBySlugOrId } from '@/lib/products';
import { SITE_URL, SITE_NAME, buildProductSeo, productOgImage, productPath } from '@/lib/seo';
import ProductDetailClient from './ProductDetailClient';
import ProductSkeleton from '@/components/product/ProductSkeleton';

/**
 * Resolve the product for both `generateMetadata` and the page body. Next
 * de-duplicates the two calls per request, and `getProductBySlugOrId` is itself
 * cached, so this is one query.
 */
async function loadProduct(slug: string) {
  try {
    return await getProductBySlugOrId(slug);
  } catch (err) {
    console.error('[product] lookup failed for', slug, err);
    return null;
  }
}

// Dynamic Open Graph & Twitter Social Media Card Metadata Generator
export async function generateMetadata({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;

  const slug = resolvedParams.slug;
  const colorQuery = typeof resolvedSearchParams.color === 'string' ? resolvedSearchParams.color : undefined;

  // Live product, and no `|| PRODUCTS[0]`: that fallback served a *different*
  // product's title, price, and image to every crawler that hit an
  // admin-created URL.
  const product = await loadProduct(slug);

  if (!product) {
    return {
      title: 'Product not found | Falak Closet',
      description: 'This design is no longer available. Browse the current Falak Closet collection.',
      robots: { index: false, follow: true }
    };
  }

  // A shared "?color=Black" link should show that colour's photo and price.
  let selectedColorName: string | undefined;
  let matchedPrice = product.price || 0;

  if (colorQuery) {
    const matchedColorObj = product.colors?.find((c) => c.name.toLowerCase() === colorQuery.toLowerCase());
    if (matchedColorObj) selectedColorName = matchedColorObj.name;

    const matchedVar = product.variations?.find((v) => !v.isHidden && v.colorName.toLowerCase() === colorQuery.toLowerCase());
    if (matchedVar) {
      if (!selectedColorName) selectedColorName = matchedVar.colorName;
      const vp = matchedVar.priceOverride || matchedVar.price;
      if (vp) matchedPrice = vp;
    }
  }

  const seo = buildProductSeo(product, selectedColorName, matchedPrice);
  const share = productOgImage(product, selectedColorName);
  const title = seo.title;
  // The colour variants are the same page to a search engine: one canonical.
  const canonicalUrl = `${SITE_URL}${productPath(product.slug)}`;
  const shareUrl = selectedColorName ? `${canonicalUrl}?color=${encodeURIComponent(selectedColorName)}` : canonicalUrl;
  const imageAlt = `${product.name}${selectedColorName ? ` – ${selectedColorName}` : ''}`;

  return {
    title,
    description: seo.description,
    keywords: [product.name, selectedColorName ? `${selectedColorName} ${product.category || ''}`.trim() : '', String(product.category || ''), product.material, product.occasion, 'Falak Closet', 'Bangladesh']
      .filter((k): k is string => Boolean(k) && k !== 'N/A'),
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${title} – ৳${matchedPrice}${seo.inStock ? '' : ' (sold out)'}`,
      description: seo.description,
      url: shareUrl,
      siteName: SITE_NAME,
      images: [{ ...share, alt: imageAlt }],
      type: 'website',
      locale: 'en_US'
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} – ৳${matchedPrice}`,
      description: seo.description,
      images: [{ url: share.url, alt: imageAlt }]
    },
    // Product Open Graph tags: price and stock show up in link previews and catalog feeds.
    other: {
      'product:price:amount': String(matchedPrice),
      'product:price:currency': 'BDT',
      'product:availability': seo.inStock ? 'in stock' : 'out of stock',
      'product:condition': 'new',
      'product:brand': SITE_NAME,
      ...(product.category ? { 'product:category': String(product.category) } : {}),
      ...(selectedColorName ? { 'product:color': selectedColorName } : {})
    }
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await loadProduct(slug);

  // A missing product is a 404, not a redirect to whatever happened to be first
  // in the catalog.
  if (!product) notFound();

  // The client reads `?color=` with useSearchParams, which needs a boundary to
  // stay prerenderable.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetailClient initialProduct={product} />
    </Suspense>
  );
}
