'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MoveRight } from 'lucide-react';
import { Product } from '@/data/products';
import { ProductCard } from '@/components/product/ProductCard';
import { cn } from '@/lib/utils';
import { SectionHeader } from './SectionHeader';

interface TopRatedSectionProps {
  products: Product[];
  title?: string;
  subtitle?: string;
  place?: 'product_details' | 'home';
}

export function TopRatedSection({
  products,
  title = 'TOP RATED PRODUCTS',
  subtitle = 'Customer favorites with our highest ratings and reviews',
  place = 'home'
}: TopRatedSectionProps) {
  // Sort products by rating descending, then review count descending
  const sortedProducts = [...products].sort((a, b) => {
    const rA = a.rating ?? 0;
    const rB = b.rating ?? 0;
    if (rB !== rA) return rB - rA;
    return (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
  });

  const displayProducts = sortedProducts.slice(0, 10);

  return (
    <section className={cn('max-w-7xl mx-auto w-full', place === 'product_details' ? 'p-0 sm:p-0 lg:px-0' : 'px-4 sm:px-6 lg:px-8')}>
      <div className="space-y-5 sm:space-y-8">
        <SectionHeader eyebrow="Customer favorites" title={title} subtitle={subtitle} href="/shop?sort=rating" compact={place === 'product_details'} />

        {/* Product Cards Grid */}
        <div className="relative z-10">
          {displayProducts.length > 0 ? (
            <div className="flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2 sm:mx-0 sm:px-0 sm:pb-0 sm:scroll-pl-0 sm:grid sm:snap-none sm:overflow-visible sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
              {displayProducts.map((product) => (
                <div key={product?.id} className="flex w-[52%] min-w-0 shrink-0 snap-start sm:w-auto"><ProductCard product={product} /></div>
              ))}
                <Link href="/shop?sort=rating" className="flex w-[34%] shrink-0 snap-start flex-col items-center justify-center gap-3 self-stretch rounded-sm bg-[#FBF6E9] text-center text-[#2B2112] sm:hidden">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A]"><ArrowRight className="h-5 w-5" /></span>
                  <span className="font-serif text-[15px]">View all</span>
                </Link>
            </div>
          ) : (
            <div className="w-full py-12 text-center text-stone-400 font-mono text-xs">
              No top rated products found.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
