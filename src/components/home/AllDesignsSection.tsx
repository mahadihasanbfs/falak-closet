'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Product } from '@/data/products';
import { ProductCard } from '@/components/product/ProductCard';
import { SectionHeader } from './SectionHeader';

type Sort = 'newest' | 'popular' | 'low' | 'high';
const TABS: { id: Sort; label: string }[] = [
  { id: 'newest', label: 'Newest' },
  { id: 'popular', label: 'Popular' },
  { id: 'low', label: 'Price: low' },
  { id: 'high', label: 'Price: high' }
];
const STEP = 12;

/** The whole catalog on the home page: sortable, 12 at a time. */
export function AllDesignsSection({ products }: { products: Product[] }) {
  const [sort, setSort] = useState<Sort>('newest');
  const [shown, setShown] = useState(STEP);

  const list = useMemo(() => {
    const t = (p: Product) => new Date(p.createdAt || 0).getTime() || 0;
    const a = [...products];
    if (sort === 'low') a.sort((x, y) => x.price - y.price);
    else if (sort === 'high') a.sort((x, y) => y.price - x.price);
    else if (sort === 'popular')
      a.sort(
        (x, y) =>
          Number(!!y.isBestSeller) - Number(!!x.isBestSeller) ||
          (y.reviewCount ?? 0) - (x.reviewCount ?? 0) ||
          t(y) - t(x)
      );
    else a.sort((x, y) => t(y) - t(x));
    return a;
  }, [products, sort]);

  const visible = list.slice(0, shown);
  const more = list.length - visible.length;

  return (
    <section id="all-designs" className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="space-y-4 sm:space-y-7">
        <SectionHeader eyebrow="The full collection" title="All designs" subtitle={`${products.length} hijabs, all in one place`} href="/shop" linkLabel="Open shop" />

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:justify-center sm:px-0" role="tablist" aria-label="Sort designs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={sort === tab.id}
              onClick={() => {
                setSort(tab.id);
                setShown(STEP);
              }}
              className={`h-10 shrink-0 rounded-full border px-5 text-[12px] font-semibold transition-colors ${
                sort === tab.id
                  ? 'border-[#2B2112] bg-[#2B2112] text-[#F4DE9A]'
                  : 'border-[#E6D9AE] bg-white text-[#2B2112]/75 hover:border-[#C99A2E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="flex flex-col items-center gap-3 pt-2">
          <p className="text-[12px] text-[#2B2112]/55">
            Showing {visible.length} of {list.length}
          </p>
          <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
            {more > 0 && (
              <button
                onClick={() => setShown((n) => n + STEP)}
                className="flex h-12 w-full items-center justify-center rounded-full bg-[#2B2112] px-10 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] sm:w-auto"
              >
                Show {Math.min(STEP, more)} more
              </button>
            )}
            <Link
              href="/shop"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#2B2112]/25 px-8 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors hover:border-[#2B2112] hover:bg-[#FBF3DF] sm:w-auto"
            >
              Filter in shop <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
