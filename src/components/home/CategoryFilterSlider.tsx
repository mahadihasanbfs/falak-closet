'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Star8 } from '@/components/ui/Ornament';
import { INITIAL_CATEGORIES } from '@/data/categories';
import { useCategories } from '@/lib/useCategories';
import { useCart } from '@/context/CartContext';
import type { Product } from '@/data/products';

interface CategoryFilterSliderProps {
  onSelectFilter?: (type: string, value: string) => void;
  activeFilter?: { type: string; val: string } | null;
}

const MAX_CATEGORY_TILES = 8;
const MAX_OCCASIONS = 10;

const norm = (v: string) => v.trim().toLowerCase();

interface CategoryTile {
  name: string;
  /** Candidate photos in priority order; the next one is used if one fails to load. */
  images: string[];
  count: number;
}

/** Distinct occasion values from the catalog, most common first. */
function occasionsOf(products: Product[]): string[] {
  const counts = new Map<string, { value: string; count: number }>();
  products.forEach((p) => {
    (p.occasion || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((item) => {
        const id = norm(item);
        const existing = counts.get(id);
        if (existing) existing.count += 1;
        else counts.set(id, { value: item, count: 1 });
      });
  });
  return [...counts.values()].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)).map((c) => c.value);
}

/**
 * Home "Shop by category / occasion". Everything here is real: categories come from
 * the live catalog (with the admin category image when set, else a product photo),
 * occasions from product data. Nothing is shown for a category with no products.
 */
export function CategoryFilterSlider({ onSelectFilter, activeFilter }: CategoryFilterSliderProps) {
  const router = useRouter();
  const { categories } = useCategories({ fallback: INITIAL_CATEGORIES });
  const { products } = useCart();

  const tiles = useMemo<CategoryTile[]>(() => {
    const groups = new Map<string, { name: string; items: Product[] }>();
    products.forEach((p) => {
      const name = (p.category || '').trim();
      if (!name) return;
      const key = norm(name);
      const g = groups.get(key);
      if (g) g.items.push(p);
      else groups.set(key, { name, items: [p] });
    });

    const managed = new Map(categories.filter((c) => !c.type || c.type === 'category').map((c) => [norm(c.name), c]));

    return [...groups.entries()]
      .map(([key, g]) => {
        const meta = managed.get(key);
        const productImages = g.items.map((p) => p.images?.[0]).filter((u): u is string => Boolean(u));
        const images = [meta?.image, ...productImages].filter((u): u is string => Boolean(u));
        return { name: meta?.name || g.name, images, count: g.items.length, featured: Boolean(meta?.isFeatured) };
      })
      .sort((a, b) => Number(b.featured) - Number(a.featured) || b.count - a.count)
      .slice(0, MAX_CATEGORY_TILES);
  }, [categories, products]);

  const occasions = useMemo<CategoryTile[]>(() => {
    const fromAdmin = categories.filter((c) => c.type === 'occasion');
    const adminImage = new Map(fromAdmin.map((c) => [norm(c.name), c.image]));
    const seen = new Set<string>();
    return [...fromAdmin.map((c) => c.name), ...occasionsOf(products)]
      .filter((o) => {
        const k = norm(o);
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, MAX_OCCASIONS)
      .map((name) => {
        const k = norm(name);
        const matching = products.filter((p) => (p.occasion || '').split(',').some((o) => norm(o) === k));
        const images = [adminImage.get(k), ...matching.map((p) => p.images?.[0])].filter((u): u is string => Boolean(u));
        return { name, images, count: matching.length };
      });
  }, [categories, products]);

  // Give every card its own photo where the catalog allows it, so the row never repeats one picture.
  const cards = useMemo(() => {
    const used = new Set<string>();
    // The admin image (first) may fail to load (e.g. a disabled CDN), so the next candidate
    // is a product photo no other card has claimed.
    const assign = (t: CategoryTile): CategoryTile => {
      const [lead, ...rest] = t.images;
      const isAdmin = Boolean(lead) && /^https?:\/\/res\.cloudinary\.com/.test(lead);
      const cdn = (u: string) => /^https?:\/\/res\.cloudinary\.com/.test(u);
      // Photos served by this site load reliably, so they go first.
      const pool = [...(isAdmin ? rest : t.images)].sort((x, y) => Number(cdn(x)) - Number(cdn(y)));
      const fresh = pool.find((u) => !used.has(u)) ?? pool[0];
      if (fresh) used.add(fresh);
      const ordered = [...(isAdmin ? [lead] : []), ...(fresh ? [fresh] : []), ...pool.filter((u) => u !== fresh)];
      return { ...t, images: ordered };
    };
    return {
      categories: tiles.map(assign),
      occasions: occasions.map(assign)
    };
  }, [tiles, occasions]);

  const pick = (type: string, value: string) => {
    if (onSelectFilter) onSelectFilter(type, value);
    else router.push(`/shop?${type}=${encodeURIComponent(value)}`);
  };

  const isActive = (type: string, value: string) => activeFilter?.type === type && norm(activeFilter.val) === norm(value);

  if (tiles.length === 0 && occasions.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" aria-label="Shop by category and occasion">
      <div className="mb-4 flex items-center gap-3 sm:mb-6 sm:justify-center">
        <span aria-hidden className="hidden h-px w-12 bg-gradient-to-r from-transparent to-[#C99A2E]/60 sm:block" />
        <h2 className="flex items-center gap-2 font-serif text-xl text-[#2B2112] sm:text-3xl">
          <Star8 className="h-3.5 w-3.5 text-[#C99A2E]" />
          Shop by style
        </h2>
        <span aria-hidden className="hidden h-px w-12 bg-gradient-to-l from-transparent to-[#C99A2E]/60 sm:block" />
      </div>

      <div className="no-scrollbar -mx-4 flex snap-x scroll-pl-4 gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0 sm:[&>*:first-child]:ml-auto sm:[&>*:last-child]:mr-auto">
        {cards.categories.map((t) => (
          <StyleCard key={`c-${t.name}`} tile={t} kind="category" active={isActive('category', t.name)} onPick={() => pick('category', t.name)} />
        ))}
        {cards.occasions.map((t) => (
          <StyleCard key={`o-${t.name}`} tile={t} kind="occasion" active={isActive('occasion', t.name)} onPick={() => pick('occasion', t.name)} />
        ))}
      </div>
    </section>
  );
}

/** Arched (mihrab) photo card: real product photo, name over a dark fade, gold ring when selected. */
function StyleCard({ tile, kind, active, onPick }: { tile: CategoryTile; kind: 'category' | 'occasion'; active: boolean; onPick: () => void }) {
  const [failed, setFailed] = useState(0);
  const src = tile.images[failed];
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      className={`group relative aspect-[3/4] w-[28vw] max-w-[200px] shrink-0 snap-start cursor-pointer overflow-hidden rounded-t-[999px] rounded-b-2xl bg-[#2B2112] text-left outline-none transition-all duration-300 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#C99A2E] focus-visible:ring-offset-2 sm:w-[170px] lg:w-[200px] ${
        active ? 'ring-2 ring-[#C99A2E] ring-offset-2' : 'ring-1 ring-[#E0B04A]/40 hover:ring-[#C99A2E]'
      }`}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes="(max-width: 640px) 28vw, 200px"
          onError={() => setFailed((n) => n + 1)}
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <Star8 className="absolute left-1/2 top-[38%] h-14 w-14 -translate-x-1/2 -translate-y-1/2 text-[#C99A2E]/40" />
      )}
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#2B2112]/90 via-[#2B2112]/25 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 flex flex-col items-center px-1.5 pb-2.5 text-center sm:px-2 sm:pb-3.5">
        <span className="text-[7.5px] font-semibold uppercase tracking-[0.2em] text-[#E0B04A] sm:text-[9px] sm:tracking-[0.24em]">{kind === 'category' ? 'Collection' : 'Occasion'}</span>
        <span className="mt-0.5 line-clamp-2 font-serif text-[12.5px] leading-tight text-[#FFF9EA] sm:mt-1 sm:text-[17px]">{tile.name}</span>
        {tile.count > 0 && <span className="mt-0.5 text-[9.5px] text-[#F4DE9A]/80 sm:mt-1 sm:text-[11px]">{tile.count} designs</span>}
      </span>
    </button>
  );
}
