'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { SectionHeader } from './SectionHeader';
import { Flame, ArrowRight, ChevronLeft, ChevronRight, Sparkles, Star, TrendingUp } from 'lucide-react';
import { Product } from '@/data/products';
import { ProductCard } from '@/components/product/ProductCard';

interface BestSellersSectionProps {
  products: Product[];
}

type TabType = 'all' | 'abayas' | 'hijabs' | 'top-rated' | 'discounts';

export function BestSellersSection({ products }: BestSellersSectionProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Filter products based on selected tab
  const getFilteredProducts = useCallback(() => {
    switch (activeTab) {
      case 'abayas':
        return products.filter(
          (p) =>
            p.category === 'Abayas' && (p.isBestSeller || p.rating >= 4.6 || p.discountPercentage > 0)
        );
      case 'hijabs':
        return products.filter(
          (p) =>
            (p.category === 'Hijabs & Dupattas' || p.category === 'Accessories') &&
            (p.isBestSeller || p.rating >= 4.5 || p.discountPercentage > 0)
        );
      case 'top-rated':
        return products.filter((p) => p.rating >= 4.8);
      case 'discounts':
        return products.filter((p) => p.discountPercentage >= 15);
      case 'all':
      default:
        const best = products.filter((p) => p.isBestSeller || p.rating >= 4.7);
        return best.length >= 4 ? best : products;
    }
  }, [products, activeTab]);

  const displayList = getFilteredProducts();

  const updateScrollState = useCallback(() => {
    if (!scrollContainerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);

    const maxScroll = scrollWidth - clientWidth;
    if (maxScroll > 0) {
      setScrollProgress(Math.min(100, Math.max(0, (scrollLeft / maxScroll) * 100)));
    } else {
      setScrollProgress(100);
    }
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.addEventListener('scroll', updateScrollState, { passive: true });
      updateScrollState();
    }
    return () => el?.removeEventListener('scroll', updateScrollState);
  }, [displayList, updateScrollState]);

  // Handle Manual Carousel Scroll
  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollContainerRef.current) return;
    const scrollAmount = scrollContainerRef.current.clientWidth * 0.75;
    scrollContainerRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  // Auto Scroll Carousel effect — pauses on hover AND while a finger is down,
  // so it never yanks the rail out from under a touch reader.
  useEffect(() => {
    if (isPaused || displayList.length <= 3) return;

    const timer = setInterval(() => {
      if (!scrollContainerRef.current) return;
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;

      if (scrollLeft + clientWidth >= scrollWidth - 15) {
        scrollContainerRef.current.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        scrollContainerRef.current.scrollBy({ left: 280, behavior: 'smooth' });
      }
    }, 6000);

    return () => clearInterval(timer);
  }, [isPaused, displayList]);

  const bestSellersList = products.filter((p) => p.isBestSeller || p.rating >= 4.7).slice(0, 10);
  const displayProducts = bestSellersList.length >= 4 ? bestSellersList : products.slice(0, 10);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
      <div className="space-y-5 sm:space-y-8">
        <SectionHeader eyebrow="Most loved" title="Best selling" subtitle="Our most beloved luxury abayas and hijabs." href="/shop?sort=popular" linkLabel="Shop all" />

        {/* Product Cards Grid */}
        <div className="relative z-10">
          {displayProducts.length > 0 ? (
            <div className="flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2 sm:mx-0 sm:px-0 sm:pb-0 sm:scroll-pl-0 sm:grid sm:snap-none sm:overflow-visible sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
              {displayProducts.map((product) => (
                <div key={product?.id} className="flex w-[52%] min-w-0 shrink-0 snap-start sm:w-auto"><ProductCard product={product} /></div>
              ))}
                <Link href="/shop?sort=popular" className="flex w-[34%] shrink-0 snap-start flex-col items-center justify-center gap-3 self-stretch rounded-sm bg-[#FBF6E9] text-center text-[#2B2112] sm:hidden">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A]"><ArrowRight className="h-5 w-5" /></span>
                  <span className="font-serif text-[15px]">View all</span>
                </Link>
            </div>
          ) : (
            <div className="w-full py-12 text-center text-stone-400 font-mono text-xs">
              No best-selling products found.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
