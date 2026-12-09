'use client';

import React, { memo, useDeferredValue, useMemo, useState } from 'react';
import { Package, ScanLine, Search, X } from 'lucide-react';
import type { Product } from '@/data/products';
import { SmartImage } from '@/components/ui/SmartImage';
import { formatCurrency } from '@/lib/utils';
import { priceRange, totalStock } from './posModel';


const ProductCard = memo(function ProductCard({ p, qty, onPick }: { p: Product; qty: number; onPick: (p: Product) => void }) {
  const stock = totalStock(p);
  const out = stock !== undefined && stock <= 0;
  const low = stock !== undefined && stock > 0 && stock <= 5;
  const range = priceRange(p);
  return (
    <li className="[content-visibility:auto] [contain-intrinsic-size:auto_300px]">
      <button
        type="button"
        onClick={() => !out && onPick(p)}
        disabled={out}
        className={`group relative block w-full text-left transition-transform duration-150 active:scale-[0.97] ${out ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'}`}
      >
        <span className={`relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-stone-200 shadow-[0_6px_18px_-12px_rgba(0,0,0,0.4)] transition-shadow duration-150 group-hover:shadow-[0_12px_26px_-14px_rgba(0,0,0,0.5)] ${qty > 0 ? 'ring-[3px] ring-[#9B050B] ring-offset-2 ring-offset-[#F6F3EE]' : ''}`}>
          {p.images?.[0] ? <SmartImage src={p.images[0]} alt={p.name} fill sizes="(max-width: 640px) 45vw, 200px" className="object-cover transition-transform duration-300 group-hover:scale-[1.04]" /> : <Package className="absolute inset-0 m-auto h-8 w-8 text-stone-400" />}
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
          {(out || low) && <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow ${out ? 'bg-stone-900 text-white' : 'bg-amber-400 text-stone-900'}`}>{out ? 'Sold out' : `${stock} left`}</span>}
          {qty > 0 && <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#9B050B] px-1.5 text-xs font-bold text-white shadow-lg ring-2 ring-white">{qty}</span>}
          <span className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-2">
            <span className="rounded-full bg-white/95 px-2.5 py-0.5 font-mono text-xs font-black text-stone-900 shadow">{range.min === range.max ? formatCurrency(range.min) : `${formatCurrency(range.min)}+`}</span>
            {!out && <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-base font-bold leading-none text-[#9B050B] shadow">+</span>}
          </span>
        </span>
        <span className="mt-2 block px-0.5">
          <span className="line-clamp-2 block text-xs font-semibold leading-snug text-stone-900">{p.name}</span>
          {p.code && <span className="mt-0.5 block font-mono text-[10px] text-stone-400">{p.code}</span>}
        </span>
      </button>
    </li>
  );
});

export function CatalogPane({
  products,
  inTicket,
  onPick,
  searchRef
}: {
  products: Product[];
  /** pieces of each product already on the ticket */
  inTicket: Record<string, number>;
  onPick: (p: Product) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const deferredQuery = useDeferredValue(query);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) if (p.category) m.set(p.category, (m.get(p.category) ?? 0) + 1);
    return m;
  }, [products]);
  const categories = useMemo(() => ['All', ...counts.keys()], [counts]);

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q) || (p.material || '').toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q);
    });
  }, [products, deferredQuery, category]);

  /** Enter in the search box = scan: exact SKU match, or the only remaining result. */
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;
    const exact = products.filter((p) => (p.code || '').toLowerCase() === q);
    const target = exact.length === 1 ? exact[0] : filtered.length === 1 ? filtered[0] : null;
    if (target) {
      onPick(target);
      setQuery('');
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3.5 px-4 pb-3 pt-4 sm:px-6 sm:pt-5">
        <form onSubmit={submit} className="relative">
          <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products or scan a SKU…"
            aria-label="Search products or scan barcode"
            className="h-14 w-full rounded-full border border-stone-200/80 bg-white pl-14 pr-28 text-base text-stone-900 shadow-[0_6px_20px_-12px_rgba(0,0,0,0.25)] placeholder-stone-400 transition-all focus:border-[#9B050B] focus:outline-none focus:ring-4 focus:ring-[#9B050B]/10 sm:text-[15px]"
          />
          <span className="absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-2">
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-800 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            ) : (
              <>
                <ScanLine className="h-5 w-5 text-stone-300" />
                <kbd className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 font-mono text-[11px] font-semibold text-stone-400">F2</kbd>
              </>
            )}
          </span>
        </form>

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Categories">
          {categories.map((c) => {
            const on = category === c;
            const n = c === 'All' ? products.length : counts.get(c) ?? 0;
            return (
              <button
                key={c}
                role="tab"
                aria-selected={on}
                onClick={() => setCategory(c)}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all cursor-pointer ${on ? 'bg-[#9B050B] text-white shadow-[0_8px_18px_-8px_rgba(155,5,11,0.8)]' : 'bg-white text-stone-700 shadow-xs ring-1 ring-stone-200 hover:ring-stone-400'}`}
              >
                {c}
                <span className={`font-mono text-[11px] ${on ? 'text-white/70' : 'text-stone-400'}`}>{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-1 sm:px-6 lg:pb-6">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-16 text-center text-stone-400">
            <Package className="h-12 w-12" strokeWidth={1.1} />
            <p className="text-base font-semibold text-stone-600">{products.length === 0 ? 'No products in the catalog' : 'No product matches'}</p>
            {query && <p className="text-sm">Try the SKU code or a shorter name.</p>}
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {filtered.map((p) => (
              <ProductCard key={p.id} p={p} qty={inTicket[p.id] ?? 0} onPick={onPick} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
