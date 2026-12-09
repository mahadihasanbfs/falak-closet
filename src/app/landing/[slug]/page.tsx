import React, { Suspense } from 'react';
import { Metadata } from 'next';
import { Fraunces } from 'next/font/google';
import { notFound } from 'next/navigation';
import { getProductBySlugOrId } from '@/lib/products';
import { formatCurrency } from '@/lib/utils';
import { SITE_URL, productOgImage } from '@/lib/seo';
import ProductSkeleton from '@/components/product/ProductSkeleton';
import LandingPageClient from './LandingPageClient';

const fraunces = Fraunces({
  variable: '--lp-display',
  subsets: ['latin'],
  weight: ['600', '800'],
  display: 'swap',
});

async function loadProduct(slug: string) {
  try {
    return await getProductBySlugOrId(slug);
  } catch (err) {
    console.error('[landing] lookup failed for', slug, err);
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);

  if (!product) {
    return {
      title: 'Special Offer | Falak Closet',
      description: 'Exclusive modest fashion promotional offer from Falak Closet.',
      robots: { index: false, follow: true },
    };
  }

  const share = productOgImage(product);
  const sellingPrice = product.price || 0;
  const regularPrice =
    product.originalPrice && product.originalPrice > 0
      ? product.originalPrice
      : sellingPrice;
  const discountPercent =
    regularPrice > sellingPrice && sellingPrice > 0
      ? Math.round(((regularPrice - sellingPrice) / regularPrice) * 100)
      : 0;
  const effectivePrice = sellingPrice > 0 ? sellingPrice : regularPrice;

  const pageTitle = `${product.name} | Special Offer | Falak Closet`;
  const description =
    discountPercent > 0
      ? `Special promotional offer on ${product.name}! Regular price: ${formatCurrency(regularPrice)}. Special offer price: ${formatCurrency(effectivePrice)} (${discountPercent}% OFF) with Cash on Delivery nationwide.`
      : `Special promotional offer on ${product.name}! Order now at ${formatCurrency(effectivePrice)} with Cash on Delivery nationwide.`;

  const canonicalUrl = `https://falakcloset.com/landing/${product.slug}`;

  return {
    title: {
      absolute: pageTitle,
    },
    description,
    // Ad landing pages repeat the product page: keep them out of search,
    // but let them unfurl properly when shared.
    robots: { index: false, follow: true },
    alternates: {
      canonical: `${SITE_URL}/product/${product.slug}`,
    },
    openGraph: {
      title: pageTitle,
      description,
      url: canonicalUrl,
      siteName: 'Falak Closet Modest Fashion',
      images: [{ ...share, alt: product.name }],
      type: 'website',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description,
      images: [share.url],
    },
    other: {
      'product:price:amount': String(effectivePrice),
      'product:price:currency': 'BDT',
      'product:availability': product.stock > 0 ? 'in stock' : 'out of stock',
      'product:condition': 'new',
      'product:brand': 'Falak Closet',
    },
  };
}

export default async function LandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await loadProduct(slug);

  if (!product) notFound();

  return (
    <div className={fraunces.variable}>
      <Suspense fallback={<ProductSkeleton />}>
        <LandingPageClient initialProduct={product} />
      </Suspense>
    </div>
  );
}
