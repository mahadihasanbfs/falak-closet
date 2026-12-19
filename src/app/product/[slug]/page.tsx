import React, { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductBySlugOrId, getProductSlugs } from '@/lib/products';
import ProductDetailClient from './ProductDetailClient';
import ProductSkeleton from '@/components/product/ProductSkeleton';
import { productMetadata } from './productMetadata';

// Cached on the CDN and rebuilt at most hourly (or when the catalog tag is busted),
// so a view costs no function time. Lookups are deliberately not wrapped in try/catch:
// a database blip must keep the last good page, not cache a 404.
export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    return (await getProductSlugs()).map(({ slug }) => ({ slug }));
  } catch {
    return [];
  }
}

// No searchParams here: reading them would make the page render on every request.
// "?color=" share previews are served by ./c/[color] through a rewrite in next.config.ts.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return productMetadata(slug);
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlugOrId(slug);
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
