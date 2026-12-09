'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  ShoppingBag,
  Home,
  LayoutGrid,
  Sparkles,
  Truck,
  User,
  X
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product } from '@/data/products';
import { formatCurrency } from '@/lib/utils';
import { Logo } from '@/components/ui/Logo';

// Safe Image Component with fallback to prevent broken image icons
function SafeImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [imgSrc, setImgSrc] = useState(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setImgSrc(src);
    setHasError(false);
  }, [src]);

  if (hasError || !imgSrc) {
    return (
      <div className="w-full h-full bg-[#2B2112]/10 flex flex-col items-center justify-center p-1 text-center text-[#2B2112]">
        <Sparkles className="w-4 h-4 text-[#2B2112]" />
        <span className="text-[8px] font-bold mt-0.5 font-mono line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      sizes="60px"
      className={className}
      onError={() => setHasError(true)}
    />
  );
}

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { cartCount, products: cartProducts, user } = useCart();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchResults, setSearchResults] = useState<Product[]>([]);

  const userName = user ? user.name.split(' ')[0] : null;

  const allStoreProducts = useMemo(() => cartProducts || [], [cartProducts]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      Promise.resolve().then(() => {
        setSearchResults([]);
      });
      return;
    }
    const q = searchQuery.toLowerCase().trim();
    const matches = allStoreProducts.filter((p: Product) => {
      const matchName = p.name.toLowerCase().includes(q);
      const matchCategory = p.category.toLowerCase().includes(q);
      const matchMaterial = (p.material || '').toLowerCase().includes(q);
      const matchWork = (p.workType || '').toLowerCase().includes(q);
      const matchCode = (p.code || '').toLowerCase().includes(q);
      const matchColor = p.colors?.some((c: { name: string; hex?: string }) => c.name.toLowerCase().includes(q) || (c.hex && c.hex.toLowerCase().includes(q)));
      const matchVar = p.variations?.some((v: { colorName: string; colorHex?: string; size?: string }) => v.colorName.toLowerCase().includes(q) || (v.colorHex && v.colorHex.toLowerCase().includes(q)) || (v.size && v.size.toLowerCase() === q));

      return matchName || matchCategory || matchMaterial || matchWork || matchCode || matchColor || matchVar;
    }).slice(0, 6);

    Promise.resolve().then(() => {
      setSearchResults(matches);
    });
  }, [searchQuery, allStoreProducts]);

  if (pathname?.startsWith('/admin') || pathname?.startsWith('/landing')) {
    return null;
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
      setIsSearchFocused(false);
    }
  };

  const getMatchedVariation = (product: Product, queryStr: string) => {
    const q = queryStr.toLowerCase().trim();
    if (!q) return null;

    const matchedColor = product.colors?.find((c) => {
      const nameMatch = c.name.toLowerCase().includes(q);
      const hexMatch = c.hex && c.hex.toLowerCase().includes(q);
      return nameMatch || hexMatch;
    });

    if (matchedColor) {
      let image = product.images?.[0];
      if ((matchedColor as any).images && (matchedColor as any).images.length > 0) {
        image = (matchedColor as any).images[0];
      } else if (typeof matchedColor.imageIndex === 'number' && product.images?.[matchedColor.imageIndex]) {
        image = product.images[matchedColor.imageIndex];
      }
      return {
        colorName: matchedColor.name,
        hex: matchedColor.hex || '#000000',
        image: image || product.images?.[0],
      };
    }

    const matchedVar = product.variations?.find((v) => {
      const colorMatch = v.colorName.toLowerCase().includes(q);
      const hexMatch = v.colorHex && v.colorHex.toLowerCase().includes(q);
      const sizeMatch = v.size && v.size.toLowerCase() === q;
      return colorMatch || hexMatch || sizeMatch;
    });

    if (matchedVar) {
      return {
        colorName: `${matchedVar.colorName}${matchedVar.size ? ` (${matchedVar.size})` : ''}`,
        hex: matchedVar.colorHex || '#000000',
        image: matchedVar.imageUrl || product.images?.[0],
      };
    }

    return null;
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md shadow-[0_1px_0_0_#E0B04A55]">
      {/* Main Top Header Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[60px] sm:h-20 gap-2 sm:gap-4">

          {/* Brand Logo */}
          <div className="shrink-0">
            <Logo variant="normal" size="md" />
          </div>

          {/* Desktop search */}
          <div className="hidden lg:block flex-1 max-w-2xl mx-8 relative">
            <form onSubmit={handleSearchSubmit} role="search" className="relative flex items-center">
              <Search className="absolute left-4 w-[18px] h-[18px] text-[#9A7416] pointer-events-none" strokeWidth={2} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 250)}
                placeholder="Search hijabs, colours…"
                aria-label="Search store products"
                className="w-full h-12 pl-12 pr-28 bg-[#F8F0DA] border border-transparent hover:border-[#E0B04A]/70 focus:bg-white focus:border-[#E0B04A] rounded-full text-[15px] text-[#2B2112] placeholder:text-stone-500 focus:outline-none focus:ring-4 focus:ring-[#E0B04A]/25 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-[88px] w-7 h-7 flex items-center justify-center rounded-full text-stone-400 hover:text-[#2B2112] hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1.5 h-9 px-5 rounded-full bg-[#2B2112] hover:bg-[#3F3016] text-[#F4DE9A] text-sm font-semibold shadow-sm hover:brightness-105 transition cursor-pointer"
              >
                Search
              </button>
            </form>

            {/* Autocomplete dropdown */}
            {isSearchFocused && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-3 bg-white border border-[#E0B04A]/40 rounded-2xl shadow-[0_20px_50px_-12px_rgba(13,21,58,0.25)] overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                <p className="px-5 pt-4 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A7416]">
                  {searchResults.length} {searchResults.length === 1 ? 'result' : 'results'}
                </p>

                <div className="max-h-[60vh] overflow-y-auto px-2 pb-2">
                  {searchResults.map((prod) => {
                    const matchedVar = getMatchedVariation(prod, searchQuery);
                    const displayImage = matchedVar?.image || prod.images?.[0] || '';

                    return (
                      <Link
                        key={prod.id}
                        href={matchedVar?.colorName ? `/product/${prod.slug}?color=${encodeURIComponent(matchedVar.colorName)}` : `/product/${prod.slug}`}
                        onClick={() => setIsSearchFocused(false)}
                        className="flex items-center gap-4 p-2.5 rounded-xl hover:bg-[#F8F0DA] transition-colors group cursor-pointer"
                      >
                        <div className="relative w-14 h-[72px] rounded-lg overflow-hidden bg-stone-100 shrink-0">
                          <SafeImage src={displayImage} alt={prod.name} className="object-cover group-hover:scale-105 transition-transform duration-300" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-[15px] text-[#2B2112] line-clamp-1">{prod.name}</p>
                          <p className="mt-0.5 text-xs text-stone-500 line-clamp-1">
                            {prod.category}{prod.code ? ` · ${prod.code}` : ''}
                          </p>
                          {matchedVar ? (
                            <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-stone-600">
                              <span className="w-3 h-3 rounded-full border border-stone-300 shrink-0" style={{ backgroundColor: matchedVar.hex }} />
                              {matchedVar.colorName}
                            </span>
                          ) : (
                            prod.colors && prod.colors.length > 0 && (
                              <span className="mt-1.5 flex items-center gap-1">
                                {prod.colors.slice(0, 5).map((c) => (
                                  <span key={c.name} className="w-3 h-3 rounded-full border border-stone-300 shrink-0" style={{ backgroundColor: c.hex }} title={c.name} />
                                ))}
                              </span>
                            )
                          )}
                        </div>

                        <div className="text-right shrink-0 pr-2">
                          <span className="block font-semibold text-[15px] text-[#2B2112]">{formatCurrency(prod.price)}</span>
                          {prod.originalPrice > prod.price && (
                            <span className="block text-xs text-stone-400 line-through">{formatCurrency(prod.originalPrice)}</span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleSearchSubmit}
                  className="w-full flex items-center justify-center gap-2 py-3.5 border-t border-[#E0B04A]/40 bg-[#F8F0DA] hover:bg-[#E0B04A]/30 text-sm font-semibold text-[#2B2112] transition-colors cursor-pointer"
                >
                  See all results for “{searchQuery}”
                  <span aria-hidden>→</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-0 sm:gap-2 -mr-2.5 sm:mr-0">
            {/* Mobile Search Icon Button */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-mobile-search'))}
              className="lg:hidden h-11 w-11 text-[#2B2112] transition-colors rounded-full hover:bg-[#FBF3DF] cursor-pointer flex items-center justify-center shrink-0 active:scale-95"
              aria-label="Open mobile search"
            >
              <Search className="w-[22px] h-[22px]" strokeWidth={1.7} />
            </button>

            {/* Cart - phone */}
            <Link
              href="/cart"
              aria-label="Shopping Cart"
              className="lg:hidden relative flex h-11 w-11 items-center justify-center rounded-full text-[#2B2112] transition-colors hover:bg-[#FBF3DF] active:scale-95 shrink-0"
            >
              <ShoppingBag className="w-[22px] h-[22px]" strokeWidth={1.7} />
              {cartCount > 0 && (
                <span className="absolute right-0.5 top-0.5 min-w-[18px] h-[18px] px-1 bg-[#2B2112] text-[#F4DE9A] text-[10px] font-bold rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Account - desktop */}
            <Link
              href="/account"
              className="hidden lg:flex items-center gap-2 h-11 pl-1.5 pr-4 rounded-full text-sm font-semibold text-[#2B2112] hover:bg-[#FFF9EA] transition-colors"
            >
              <span className="w-8 h-8 rounded-full bg-[#FBF3DF] text-[#2B2112] flex items-center justify-center">
                <User className="w-4 h-4" />
              </span>
              <span>{userName ? userName : 'Login'}</span>
            </Link>

            {/* Cart - desktop */}
            <Link
              href={'/cart'}
              className="hidden lg:flex relative h-11 items-center gap-2 pl-4 pr-5 rounded-full bg-[#2B2112] hover:bg-[#3F3016] text-[#F4DE9A] text-sm font-semibold shadow-sm hover:brightness-105 transition shrink-0"
              aria-label="Shopping Cart"
            >
              <ShoppingBag className="w-5 h-5 text-[#E0B04A]" strokeWidth={1.8} />
              <span>Cart</span>
              {cartCount > 0 && (
                <span className="min-w-5 h-5 px-1.5 bg-[#E0B04A] text-[#2B2112] text-xs font-bold rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>

      {/* Desktop navigation row */}
      <div className="hidden lg:block bg-white border-t border-[#E0B04A]/30">
        <div className="max-w-7xl mx-auto px-8">
          <nav className="flex items-center justify-center gap-12" aria-label="Main">
            {[
              { href: '/', label: 'Home' },
              { href: '/shop', label: 'Shop' },
              { href: '/live-promotions', label: 'Live Promotions' },
              { href: '/track', label: 'Track Order' }
            ].map(({ href, label }) => {
              const active = pathname === href;
              const link = (
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`group/link relative block py-4 text-[13px] uppercase tracking-[0.16em] transition-colors ${
                    active ? 'font-semibold text-[#2B2112]' : 'font-medium text-[#2B2112]/65 hover:text-[#2B2112]'
                  }`}
                >
                  {label}
                  <span
                    aria-hidden
                    className={`absolute inset-x-0 bottom-0 h-0.5 origin-center bg-[#E0B04A] transition-transform duration-300 ${
                      active ? 'scale-x-100' : 'scale-x-0 group-hover/link:scale-x-100'
                    }`}
                  />
                </Link>
              );

              return <React.Fragment key={href}>{link}</React.Fragment>;
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
