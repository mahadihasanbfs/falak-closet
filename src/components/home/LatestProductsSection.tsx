'use client';

import React from 'react';
import Link from 'next/link';
import { SectionHeader } from './SectionHeader';
import { Product } from '@/data/products';
import { ProductCard } from '@/components/product/ProductCard';

interface LatestProductsSectionProps {
  products: Product[];
  title?: string;
  subtitle?: string;
}

export function LatestProductsSection({
  products,
  title = 'LATEST PRODUCTS',
  subtitle = 'Discover our recently added modest styles'
}: LatestProductsSectionProps) {
  // Take the first 3 products for this compact display
  const latestList = products.slice(0, 5);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
      <div className="space-y-5 sm:space-y-8">
        <SectionHeader eyebrow="Just in" title={title} subtitle={subtitle} href="/shop?sort=newest" />

        {/* Product Cards Grid */}
        <div className="relative z-10">
          {latestList.length > 0 ? (
            <div className="flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2 sm:mx-0 sm:px-0 sm:pb-0 sm:scroll-pl-0 sm:grid sm:snap-none sm:overflow-visible sm:grid-cols-5 sm:gap-4">
              {latestList.map((product) => (
                <div key={product?.id} className="flex w-[52%] min-w-0 shrink-0 snap-start sm:w-auto"><ProductCard product={product} /></div>
              ))}
            </div>
          ) : (
            <div className="w-full py-12 text-center text-stone-400 font-mono text-xs">
              No products found.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
