'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Product } from '@/data/products';
import { SectionHeader } from './SectionHeader';

/** "Shop by colour": real colours from the live catalog, most-used first. */
export function ColorShopSection({ products }: { products: Product[] }) {
  const colors = useMemo(() => {
    const map = new Map<string, { name: string; hex: string; count: number }>();
    for (const p of products) {
      const seen = new Set<string>();
      for (const c of p.colors || []) {
        const name = (c?.name || '').trim();
        const key = name.toLowerCase();
        if (!name || seen.has(key)) continue;
        seen.add(key);
        const cur = map.get(key);
        if (cur) cur.count += 1;
        else map.set(key, { name, hex: c.hex || '#ddd', count: 1 });
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 16);
  }, [products]);

  if (colors.length < 4) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Shop by colour">
      <div className="space-y-4 sm:space-y-7">
        <SectionHeader eyebrow="Find your shade" title="Shop by colour" subtitle="Tap a colour to see every hijab in it" href="/shop" linkLabel="All colours" />
        <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-x-7 sm:gap-y-6 sm:overflow-visible sm:px-0">
          {colors.map((c) => (
            <Link
              key={c.name}
              href={`/shop?color=${encodeURIComponent(c.name)}`}
              className="group flex w-[64px] shrink-0 flex-col items-center gap-2 text-center sm:w-[76px]"
            >
              <span className="rounded-full border border-[#E0B04A]/60 p-[3px] transition-colors group-hover:border-[#C99A2E]">
                <span
                  className="block h-[50px] w-[50px] rounded-full border border-black/10 shadow-inner sm:h-[62px] sm:w-[62px]"
                  style={{ backgroundColor: c.hex }}
                />
              </span>
              <span className="line-clamp-2 text-[11px] font-medium leading-tight text-[#2B2112] sm:text-[12px]">{c.name}</span>
              <span className="-mt-1.5 text-[10px] text-[#2B2112]/45">{c.count}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
