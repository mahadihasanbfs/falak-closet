'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Product } from '@/data/products';
import { SectionHeader } from './SectionHeader';
import { ProductCard } from '@/components/product/ProductCard';
import { cn } from '@/lib/utils';
import { Star8 } from '@/components/ui/Ornament';

interface NewArrivalSectionProps {
  products: Product[];
  title?: string;
  subtitle?: string;
  /** Pill next to the heading — pass `null` to hide (e.g. on the product page). */
  badge?: string | null;
  place: 'product_details' | 'home';
  /** Where "View all" goes. */
  href?: string;
}

export function NewArrivalSection({
  products,
  title = 'NEW ARRIVALS',
  subtitle = 'Our latest hijabs, fresh from the studio',
  badge = 'Fresh Drop',
  place = 'home',
  href = '/shop?sort=newest'
}: NewArrivalSectionProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Filter or sort for new arrivals (newest items first)
  const newArrivalsList = products.length > 0 ? products : [];

  const updateScrollState = () => {
    if (!scrollContainerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.addEventListener('scroll', updateScrollState, { passive: true });
      updateScrollState();
    }
    return () => el?.removeEventListener('scroll', updateScrollState);
  }, [products]);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollContainerRef.current) return;
    const scrollAmount = scrollContainerRef.current.clientWidth * 0.75;
    scrollContainerRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  const displayProducts = newArrivalsList.slice(0, 10);
  // Callers pass ALL-CAPS titles; show them in normal sentence case.
  const displayTitle = title === title.toUpperCase() ? title.charAt(0) + title.slice(1).toLowerCase() : title;

  return (
    <section className={cn('max-w-7xl mx-auto w-full', place === 'product_details' ? 'p-0 sm:p-0 lg:px-0' : 'px-4 sm:px-6 lg:px-8')}>
      <div className={cn('space-y-5 sm:space-y-8', place === 'product_details' && 'p-0')}>
        <SectionHeader eyebrow={place === 'home' ? badge ?? undefined : undefined} title={displayTitle} subtitle={subtitle} href={href} compact={place === 'product_details'} />

        {/* Product Cards Grid */}
        <div className="relative z-10">
          {displayProducts.length > 0 ? (
            <div className="flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2 sm:mx-0 sm:px-0 sm:pb-0 sm:scroll-pl-0 sm:grid sm:snap-none sm:overflow-visible sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
              {displayProducts.map((product) => (
                <div key={product?.id} className="flex w-[52%] min-w-0 shrink-0 snap-start sm:w-auto"><ProductCard product={product} /></div>
              ))}
                <Link href={href} className="flex w-[34%] shrink-0 snap-start flex-col items-center justify-center gap-3 self-stretch rounded-sm bg-[#FBF6E9] text-center text-[#2B2112] sm:hidden">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A]"><ArrowRight className="h-5 w-5" /></span>
                  <span className="font-serif text-[15px]">View all</span>
                </Link>
            </div>
          ) : (
            <div className="w-full py-12 text-center text-stone-400 font-mono text-xs">
              No products found in new arrivals collection.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
