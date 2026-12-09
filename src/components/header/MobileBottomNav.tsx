'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Search, X, Sparkles, Clock } from 'lucide-react';
import { HomeIcon, ShopIcon, BagIcon, UserIcon } from './NavIcons';
import { useCart } from '@/context/CartContext';
import { Product } from '@/data/products';
import { formatCurrency } from '@/lib/utils';

const RECENT_SEARCHES_KEY = 'falak_recent_searches';
const MAX_RECENT_SEARCHES = 6;

/** Persisted recent search queries — newest first, capped, deduped. */
function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((q): q is string => typeof q === 'string').slice(0, MAX_RECENT_SEARCHES) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return loadRecentSearches();
  const next = [trimmed, ...loadRecentSearches().filter((q) => q.toLowerCase() !== trimmed.toLowerCase())].slice(0, MAX_RECENT_SEARCHES);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    /* private mode / quota — recents are a bonus, never a blocker */
  }
  return next;
}

// Safe Image Component for search results
function SafeImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [imgSrc, setImgSrc] = useState(src);
  const [hasError, setHasError] = useState(false);

  // Derived-state adjustment during render — re-sync when the caller swaps
  // the image (no effect, so no cascading renders).
  const [prevSrc, setPrevSrc] = useState(src);
  if (prevSrc !== src) {
    setPrevSrc(src);
    setImgSrc(src);
    setHasError(false);
  }

  if (hasError || !imgSrc) {
    return (
      <div className="w-full h-full bg-[#2B2112]/10 flex flex-col items-center justify-center p-1 text-center text-[#2B2112]">
        <Sparkles className="w-4 h-4 text-[#8A6510]" />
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

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
    </svg>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { cartCount, setIsCartDrawerOpen, products: cartProducts } = useCart();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  // Live catalog only — see the note in Header.tsx.
  const allStoreProducts = useMemo(() => cartProducts ?? [], [cartProducts]);

  // Listen for global open-mobile-search event from header search icon
  useEffect(() => {
    const handleOpenSearch = () => setIsSearchOpen(true);
    window.addEventListener('open-mobile-search', handleOpenSearch);
    return () => window.removeEventListener('open-mobile-search', handleOpenSearch);
  }, []);

  // Read localStorage after mount — during the hydration render it would make
  // the client output diverge from the server HTML (React error #418).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore of persisted recents; the sheet is closed at mount so this can't cascade visibly
    setRecentSearches(loadRecentSearches());
  }, []);

  // Real colours from the live catalog, most used first.
  const catalogColors = useMemo(() => {
    const map = new Map<string, { name: string; hex: string; n: number }>();
    for (const p of allStoreProducts) {
      for (const c of p.colors ?? []) {
        const key = c.name.trim().toLowerCase();
        if (!key) continue;
        const cur = map.get(key);
        if (cur) cur.n += 1;
        else map.set(key, { name: c.name.trim(), hex: c.hex || '#cccccc', n: 1 });
      }
    }
    return [...map.values()].sort((a, b) => b.n - a.n).slice(0, 12);
  }, [allStoreProducts]);

  // Results are pure derived state — no effect needed.
  const searchResults = useMemo<Product[]>(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];

    return allStoreProducts.filter((p) => {
      const matchName = p.name.toLowerCase().includes(q);
      const matchCategory = p.category.toLowerCase().includes(q);
      const matchMaterial = (p.material || '').toLowerCase().includes(q);
      const matchWork = (p.workType || '').toLowerCase().includes(q);
      const matchCode = (p.code || '').toLowerCase().includes(q);
      const matchColor = p.colors?.some((c) => c.name.toLowerCase().includes(q) || (c.hex && c.hex.toLowerCase().includes(q)));
      const matchVar = p.variations?.some((v) => v.colorName.toLowerCase().includes(q) || (v.colorHex && v.colorHex.toLowerCase().includes(q)) || (v.size && v.size.toLowerCase() === q));

      return matchName || matchCategory || matchMaterial || matchWork || matchCode || matchColor || matchVar;
    }).slice(0, 8);
  }, [searchQuery, allStoreProducts]);

  // While the fullscreen search sheet is open: lock background scroll and
  // let Escape (or the Android back gesture's popstate) close it.
  useEffect(() => {
    if (!isSearchOpen) return;

    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);

    // Push a history entry so the hardware/gesture back closes the sheet
    // instead of leaving the site.
    window.history.pushState({ falakSearchSheet: true }, '');
    const onPopState = () => setIsSearchOpen(false);
    window.addEventListener('popstate', onPopState);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPopState);
      // If the sheet closed via Cancel/Escape (not the back gesture), our pushed
      // entry is still on top — consume it so the shopper's next back press
      // actually leaves instead of hitting a no-op. When closing via popstate or
      // in-app navigation the marker is already gone, so this is a no-op.
      if (window.history.state?.falakSearchSheet) {
        window.history.replaceState({}, '');
        window.history.back();
      }
    };
  }, [isSearchOpen]);

  // Close the search modal when the pathname changes (e.g. user clicks nav items)
  useEffect(() => {
    setIsSearchOpen(false);
  }, [pathname]);

  // The product page has its own sticky Add / Buy bar; stacking two bars wastes a fifth of a phone screen.
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/landing') || pathname?.startsWith('/product/')) {
    return null;
  }

  // Strip the search-sheet history marker before an in-app navigation so the
  // cleanup above doesn't pop the navigation we're about to push.
  const stripSheetHistoryMarker = () => {
    if (window.history.state?.falakSearchSheet) {
      window.history.replaceState({}, '');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setRecentSearches(saveRecentSearch(searchQuery));
      stripSheetHistoryMarker();
      router.push(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
      setIsSearchOpen(false);
    }
  };

  const handleClearRecents = () => {
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch { /* ignore */ }
    setRecentSearches([]);
  };

  const getMatchedVariation = (product: Product, queryStr: string) => {
    const q = queryStr.toLowerCase().trim();
    if (!q) return null;

    const matchedColor = product.colors?.find((c) => {
      return c.name.toLowerCase().includes(q) || (c.hex && c.hex.toLowerCase().includes(q));
    });

    if (matchedColor) {
      let image = product.images?.[0];
      if (matchedColor.images && matchedColor.images.length > 0) {
        image = matchedColor.images[0];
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
      return v.colorName.toLowerCase().includes(q) || (v.colorHex && v.colorHex.toLowerCase().includes(q)) || (v.size && v.size.toLowerCase() === q);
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

  const navItems = [
    { id: 'home', label: 'Home', href: '/', icon: HomeIcon },
    { id: 'whatsapp', label: 'WhatsApp', href: 'https://wa.me/8801799775487?text=Hello%2C%20I%20have%20a%20question%20about%20Falak%20Closet', icon: WhatsAppIcon, isExternal: true },
    { id: 'shop', label: 'Shop', href: '/shop', icon: ShopIcon },
    { id: 'cart', label: 'Cart', href: '/cart', icon: BagIcon },
    { id: 'account', label: 'Account', href: '/account', icon: UserIcon }
  ];

  return (
    <>
      {/* Mobile Search Modal Sheet */}
      {isSearchOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[70] flex flex-col bg-white animate-in fade-in slide-in-from-bottom duration-200"
          role="dialog"
          aria-modal="true"
          aria-label="Search products"
        >
          {/* Search bar */}
          <div className="flex items-center gap-2 border-b border-[#EFE6CC] bg-[#FFFDF8] px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
            <form onSubmit={handleSearchSubmit} className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-4 h-[18px] w-[18px] text-[#8A6510]" strokeWidth={1.8} />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search hijabs or colours"
                aria-label="Search products"
                className="h-12 w-full rounded-full border border-[#E0B04A]/60 bg-[#FBF6E9] pl-11 pr-11 text-[15px] text-[#2B2112] placeholder:text-[#2B2112]/40 focus:border-[#C99A2E] focus:outline-none focus:ring-2 focus:ring-[#C99A2E]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#2B2112]/10 text-[#2B2112]/70 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>
            <button
              onClick={() => setIsSearchOpen(false)}
              className="h-12 px-2 text-[14px] font-medium text-[#2B2112]/70 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain bg-white px-4 pb-6">
            {searchResults.length > 0 ? (
              <>
                <p className="pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6510]">
                  {searchResults.length} result{searchResults.length > 1 ? 's' : ''}
                </p>
                <ul className="divide-y divide-[#EFE6CC]">
                  {searchResults.map((prod) => {
                    const matchedVar = getMatchedVariation(prod, searchQuery);
                    const displayImage = matchedVar?.image || prod.images?.[0] || '';
                    return (
                      <li key={prod.id}>
                        <Link
                          href={matchedVar?.colorName ? `/product/${prod.slug}?color=${encodeURIComponent(matchedVar.colorName)}` : `/product/${prod.slug}`}
                          onClick={() => {
                            setRecentSearches(saveRecentSearch(searchQuery));
                            stripSheetHistoryMarker();
                            setIsSearchOpen(false);
                          }}
                          className="flex items-center gap-3.5 py-3 active:bg-[#FBF3DF]"
                        >
                          <div className="relative h-[72px] w-[60px] shrink-0 overflow-hidden rounded-lg border border-[#E6D9AE] bg-[#FBF6E9] ring-1 ring-inset ring-[#E0B04A]/30">
                            <SafeImage src={displayImage} alt={prod.name} className="object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 font-serif text-[16px] leading-snug text-[#2B2112]">{prod.name}</p>
                            {matchedVar ? (
                              <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[#2B2112]/65">
                                <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: matchedVar.hex }} />
                                <span className="truncate">{matchedVar.colorName}</span>
                              </p>
                            ) : (
                              prod.colors && prod.colors.length > 1 && (
                                <p className="mt-1 text-[12px] text-[#2B2112]/55">{prod.colors.length} colours</p>
                              )
                            )}
                            <p className="mt-1 font-serif text-[16px] font-semibold text-[#8A6510]">{formatCurrency(prod.price)}</p>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : searchQuery.trim() ? (
              <div className="py-16 text-center">
                <Search className="mx-auto h-7 w-7 text-[#C99A2E]" strokeWidth={1.4} />
                <p className="mt-3 font-serif text-[18px] text-[#2B2112]">Nothing found for “{searchQuery.trim()}”</p>
                <p className="mt-1 text-[13px] text-[#2B2112]/60">Try a colour, like black or olive.</p>
                <Link
                  href="/shop"
                  onClick={() => { stripSheetHistoryMarker(); setIsSearchOpen(false); }}
                  className="mt-5 inline-flex h-11 items-center rounded-full bg-[#2B2112] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4DE9A]"
                >
                  Browse all hijabs
                </Link>
              </div>
            ) : (
              <div className="space-y-7 pt-5">
                {recentSearches.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6510]">Recent</h3>
                      <button onClick={handleClearRecents} className="min-h-[32px] text-[12px] text-[#2B2112]/55 underline underline-offset-4 cursor-pointer" aria-label="Clear recent searches">
                        Clear
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {recentSearches.map((q) => (
                        <button
                          key={q}
                          onClick={() => setSearchQuery(q)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E0B04A]/50 bg-[#FFFDF8] px-4 text-[14px] text-[#2B2112] active:scale-95 cursor-pointer"
                        >
                          <Clock className="h-3.5 w-3.5 text-[#8A6510]" />
                          <span className="max-w-[140px] truncate">{q}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {catalogColors.length > 0 && (
                  <section>
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6510]">Shop by colour</h3>
                    <div className="mt-3 grid grid-cols-4 gap-x-2 gap-y-4">
                      {catalogColors.map((c) => (
                        <button
                          key={c.name}
                          onClick={() => setSearchQuery(c.name)}
                          className="flex flex-col items-center gap-1.5 active:scale-95 cursor-pointer"
                        >
                          <span className="h-12 w-12 rounded-full border border-black/10 ring-2 ring-[#FBF6E9] ring-offset-1 ring-offset-[#E6D9AE]" style={{ backgroundColor: c.hex }} />
                          <span className="w-full truncate text-center text-[12px] text-[#2B2112]/80">{c.name}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <Link
                  href="/shop"
                  onClick={() => { stripSheetHistoryMarker(); setIsSearchOpen(false); }}
                  className="flex h-12 items-center justify-center rounded-full border border-[#2B2112]/80 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#2B2112]"
                >
                  Browse all hijabs
                </Link>
              </div>
            )}
          </div>

          {searchQuery.trim() && searchResults.length > 0 && (
            <div className="border-t border-[#EFE6CC] bg-[#FFFDF8] px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2B2112] text-[12px] font-semibold uppercase tracking-[0.18em] text-[#F4DE9A] active:scale-[0.99] cursor-pointer"
              >
                See all results <span aria-hidden>→</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Floating dock: soft ivory glass, the active tab is a brown pill with a gold icon.
          Safe-area padded so the iOS home indicator never overlaps it. */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-50 pointer-events-none select-none">
        <nav
          className="pointer-events-auto grid grid-cols-5 rounded-t-[28px] rounded-b-none border border-b-0 border-[#EFE6CC] bg-white/95 px-2 pt-2 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-14px_rgba(43,33,18,0.3)] backdrop-blur-xl"
          aria-label="Main navigation"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            const tab = 'group relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1 outline-none active:scale-95 transition-transform duration-150';
            
            if (item.isExternal) {
              return (
                <a
                  key={item.id}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                  aria-label="Contact us on WhatsApp"
                  className={tab}
                >
                  <span className="flex h-9 w-14 items-center justify-center">
                    <Icon className="h-[22px] w-[22px] text-[#25D366]" />
                  </span>
                  <span className="text-[10px] font-medium leading-none tracking-wide text-[#2B2112]/50">WhatsApp</span>
                </a>
              );
            }

            return (
              <Link
                key={item.id}
                href={item.href}
                style={{ WebkitTapHighlightColor: 'transparent' }}
                aria-current={isActive ? 'page' : undefined}
                className={tab}
              >
                <span
                  className={`relative flex h-9 w-14 items-center justify-center rounded-full transition-all duration-300 ${
                    isActive ? 'text-[#2B2112] bg-[radial-gradient(closest-side,rgba(224,176,74,0.30),transparent)]' : 'text-[#2B2112]/45'
                  }`}
                >
                  <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 1.9 : 1.5} />
                  {item.id === 'cart' && cartCount > 0 && (
                    <span
                      key={cartCount}
                      className="absolute -right-0.5 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#2B2112] px-1 text-[9.5px] font-semibold text-[#F4DE9A] ring-2 ring-white animate-fade-in"
                    >
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                </span>
                <span className={`text-[10px] leading-none tracking-wide ${isActive ? 'font-semibold text-[#2B2112]' : 'font-medium text-[#2B2112]/50'}`}>{item.label}</span>
                <span
                  aria-hidden
                  className={`absolute top-0 left-1/2 h-[5px] w-[5px] -translate-x-1/2 rotate-45 bg-[#C99A2E] transition-all duration-300 ${isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}
                />
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
