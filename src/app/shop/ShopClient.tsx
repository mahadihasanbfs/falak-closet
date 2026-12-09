'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  SlidersHorizontal,
  X,
  RotateCcw,
  Sparkles,
  Grid2X2,
  ChevronDown,
  Check,
  Palette,
  Shirt,
  Tag,
  Sun,
  Search,
  Ruler,
  Layers,
  Wallet,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { Product } from '@/data/products';
import { ProductCard } from '@/components/product/ProductCard';
import { INITIAL_CATEGORIES } from '@/data/categories';
import { useCategories } from '@/lib/useCategories';
import { filterProducts } from '@/lib/utils';
import { useAnalytics } from '@/context/AnalyticsContext';
import { useCart } from '@/context/CartContext';

/** One selectable filter value, with how many products actually carry it. */
interface Facet {
  value: string;
  count: number;
  hex?: string;
}

/** A price band derived from the catalog's real min/max. */
interface PriceBand {
  /** URL value, e.g. "1000-2500" — `""` means "any". */
  value: string;
  label: string;
  count: number;
}

/** Matches `norm()` in lib/utils so counts and filtering never disagree. */
function norm(value: string | undefined | null): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '4XL', 'FREE SIZE', 'ONE SIZE'];

/** Products rendered per page — caps DOM size / image count on large catalogs. */
const SHOP_PAGE_SIZE = 12;

function sizeRank(size: string): number {
  const idx = SIZE_ORDER.indexOf(size.trim().toUpperCase());
  return idx === -1 ? SIZE_ORDER.length : idx;
}

/**
 * Count distinct products per value of a single scalar field.
 * Values are grouped by their normalised form but displayed using the first
 * spelling seen, so "Party wear" and "party-wear" collapse into one facet.
 */
function scalarFacets(products: Product[], key: 'workType' | 'occasion' | 'material' | 'weather'): Facet[] {
  const map = new Map<string, Facet>();

  products.forEach((p) => {
    const raw = (p[key] || '').trim();
    if (!raw) return;
    const items = Array.from(new Set(raw.split(',').map((s) => s.trim()).filter(Boolean)));
    items.forEach((item) => {
      const id = norm(item);
      if (!id) return;
      const existing = map.get(id);
      if (existing) existing.count += 1;
      else map.set(id, { value: item, count: 1 });
    });
  });

  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** Colours from both `colors[]` and the variation matrix, counted once per product. */
function colorFacets(products: Product[]): Facet[] {
  const map = new Map<string, Facet>();

  products.forEach((p) => {
    const seen = new Set<string>();
    const add = (name: string, hex: string) => {
      const id = norm(name);
      if (!id || seen.has(id)) return;
      seen.add(id);
      const existing = map.get(id);
      if (existing) existing.count += 1;
      else {
        let finalHex = hex;
        if ((!finalHex || finalHex === '#000000' || finalHex === '#000') && p.colors) {
          const match = p.colors.find((c) => norm(c.name) === id);
          if (match?.hex) finalHex = match.hex;
        }
        map.set(id, { value: name.trim(), hex: finalHex || '#000000', count: 1 });
      }
    };

    p.colors?.forEach((c) => add(c.name, c.hex));
    p.variations?.forEach((v) => {
      if (!v.isHidden && v.colorName) {
        add(v.colorName, v.colorHex || '');
      }
    });
  });

  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** Sizes from both `sizes[]` and the variation matrix, in garment order. */
function sizeFacets(products: Product[]): Facet[] {
  const map = new Map<string, Facet>();

  products.forEach((p) => {
    const seen = new Set<string>();
    const add = (size: string) => {
      const id = norm(size);
      if (!id || seen.has(id)) return;
      seen.add(id);
      const existing = map.get(id);
      if (existing) existing.count += 1;
      else map.set(id, { value: size.trim(), count: 1 });
    };

    p.sizes?.forEach(add);
    p.variations?.forEach((v) => {
      if (!v.isHidden && v.size) {
        add(v.size);
      }
    });
  });

  return Array.from(map.values()).sort(
    (a, b) => sizeRank(a.value) - sizeRank(b.value) || a.value.localeCompare(b.value)
  );
}

/**
 * Four bands spanning the catalog's actual price range, so the brackets stay
 * meaningful whether the store sells ৳500 scarves or ৳50,000 couture.
 */
function priceBands(products: Product[]): PriceBand[] {
  const prices = products.map((p) => p.price).filter((n) => Number.isFinite(n) && n > 0);
  if (prices.length < 2) return [];

  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (max <= min) return [];

  // Round the cut points to something a shopper would recognise.
  const step = (max - min) / 4;
  const round = (n: number) => Math.max(1, Math.round(n / 100) * 100);
  const cuts = [round(min + step), round(min + step * 2), round(min + step * 3)];
  const edges = [0, ...cuts, Number.MAX_SAFE_INTEGER];

  const bands: PriceBand[] = [];
  for (let i = 0; i < edges.length - 1; i += 1) {
    const lo = edges[i];
    const hi = edges[i + 1];
    const count = prices.filter((n) => n >= lo && (hi === Number.MAX_SAFE_INTEGER ? true : n < hi)).length;
    if (count === 0) continue;

    bands.push({
      value: `${lo}-${hi === Number.MAX_SAFE_INTEGER ? '' : hi}`,
      label:
        hi === Number.MAX_SAFE_INTEGER
          ? `৳${lo.toLocaleString('en-IN')}+`
          : `৳${lo.toLocaleString('en-IN')} – ৳${hi.toLocaleString('en-IN')}`,
      count
    });
  }

  // A single band filters nothing.
  return bands.length > 1 ? bands : [];
}

// ─── Filter UI ───────────────────────────────────────────────────────────────

interface Facets {
  colors: Facet[];
  workTypes: Facet[];
  occasions: Facet[];
  materials: Facet[];
  weathers: Facet[];
  sizes: Facet[];
  prices: PriceBand[];
}

/** Structural subset of `Category` — all this panel needs from the taxonomy. */
interface ManagedCategory {
  id: string;
  name: string;
  slug: string;
  type?: string;
  subCategories?: { id: string; name: string; slug: string }[];
}

/** One collapsible filter group. Opens by default when it has a selection. */
function FilterSection({
  title,
  icon,
  selected,
  defaultOpen = false,
  onClear,
  children
}: {
  title: string;
  icon: React.ReactNode;
  /** Text of the current selection, shown next to the title. */
  selected?: string;
  defaultOpen?: boolean;
  onClear?: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen || Boolean(selected));
  return (
    <section className="border-b border-[#EFE6CC] py-4 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-h-[36px] flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <span className="text-[#C99A2E]">{icon}</span>
          <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#2B2112]">{title}</span>
          {selected && (
            <span className="max-w-[7rem] truncate rounded-full bg-[#FBF3DF] px-2 py-0.5 text-[10px] font-semibold text-[#8A6510]">{selected}</span>
          )}
        </button>
        {selected && onClear && (
          <button type="button" onClick={onClear} className="cursor-pointer text-[11px] font-medium text-[#8A6510] hover:underline">
            Clear
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#2B2112]/60 hover:bg-[#FBF3DF]"
        >
          <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && <div className="pt-2.5">{children}</div>}
    </section>
  );
}

/** Check-row list: label, count, gold tick when chosen. */
function OptionList({
  options,
  isOn,
  onToggle
}: {
  options: { value: string; label?: string; count: number }[];
  isOn: (value: string) => boolean;
  onToggle: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const visible = query.trim() ? options.filter((o) => (o.label || o.value).toLowerCase().includes(query.toLowerCase().trim())) : options;
  return (
    <div>
      {options.length > 8 && (
        <div className="relative mb-2">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            className="w-full rounded-full border border-[#EFE6CC] bg-[#FBF6E9]/60 py-2 pl-9 pr-3 text-xs focus:border-[#C99A2E] focus:outline-none"
          />
        </div>
      )}
      <div className="max-h-56 space-y-0.5 overflow-y-auto pr-1">
        {visible.map((opt) => {
          const on = isOn(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onToggle(opt.value)}
              aria-pressed={on}
              className="group flex min-h-[40px] w-full cursor-pointer items-center gap-3 rounded-lg px-1.5 text-left text-[13px] transition-colors hover:bg-[#FBF6E9]"
            >
              <span
                className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                  on ? 'border-[#2B2112] bg-[#2B2112] text-[#F4DE9A]' : 'border-[#D9CDA6] bg-white group-hover:border-[#C99A2E]'
                }`}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className={`min-w-0 flex-1 truncate ${on ? 'font-semibold text-[#2B2112]' : 'text-[#2B2112]/80'}`}>{opt.label || opt.value}</span>
              <span className="text-[11px] tabular-nums text-[#2B2112]/40">{opt.count}</span>
            </button>
          );
        })}
        {visible.length === 0 && <p className="px-2 py-2 text-[11px] italic text-stone-400">No match for “{query}”</p>}
      </div>
    </div>
  );
}

/** Pill chips — for short values like sizes, seasons and price bands. */
function ChipGroup({
  options,
  isOn,
  onToggle
}: {
  options: { value: string; label?: string; count: number }[];
  isOn: (value: string) => boolean;
  onToggle: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const on = isOn(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onToggle(opt.value)}
            aria-pressed={on}
            className={`min-h-[36px] cursor-pointer rounded-full border px-3.5 text-[12px] transition-colors ${
              on
                ? 'border-[#2B2112] bg-[#2B2112] font-semibold text-[#F4DE9A]'
                : 'border-[#E6D9AE] bg-white text-[#2B2112]/80 hover:border-[#C99A2E]'
            }`}
          >
            {opt.label || opt.value}
            <span className={`ml-1.5 text-[10px] ${on ? 'text-[#F4DE9A]/70' : 'text-[#2B2112]/40'}`}>{opt.count}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Round colour dots; the chosen colour's name appears in the section header. */
function SwatchGrid({
  options,
  isOn,
  onToggle
}: {
  options: Facet[];
  isOn: (value: string) => boolean;
  onToggle: (value: string) => void;
}) {
  return (
    <div className="grid max-h-[16rem] grid-cols-2 gap-1.5 overflow-y-auto py-1 pr-1">
      {options.map((opt) => {
        const on = isOn(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onToggle(opt.value)}
            aria-pressed={on}
            title={`${opt.value} (${opt.count})`}
            className={`group flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border px-2 py-1 text-left transition-colors ${
              on ? 'border-[#2B2112] bg-[#FBF3DF]' : 'border-[#E6D9AE] bg-white hover:border-[#C99A2E]'
            }`}
          >
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 ring-black/15"
              style={{ backgroundColor: opt.hex || '#E7E1D2' }}
            >
              {on && <Check className="h-3.5 w-3.5 text-white drop-shadow" strokeWidth={3} />}
            </span>
            <span className={`min-w-0 flex-1 truncate text-[12px] leading-none ${on ? 'font-semibold text-[#2B2112]' : 'text-[#2B2112]/80'}`}>
              {opt.value}
            </span>
            <span className="pr-1 text-[10px] text-[#2B2112]/40">{opt.count}</span>
          </button>
        );
      })}
    </div>
  );
}

function FilterPanel({
  facets,
  catalog,
  managedCategories,
  params,
  setParam
}: {
  facets: Facets;
  catalog: Product[];
  managedCategories: ManagedCategory[];
  params: Record<string, string>;
  setParam: (key: string, value: string) => void;
  setParams: (patch: Record<string, string>) => void;
}) {
  // Choosing a value never closes the mobile drawer: the result count on its
  // button updates live, so shoppers can stack filters.
  const toggle = (key: string) => (value: string) => setParam(key, norm(params[key]) === norm(value) ? 'All' : value);
  const clear = (key: string) => () => setParam(key, 'All');
  const on = (key: string) => (value: string) => norm(params[key]) === norm(value);
  const has = (key: string) => (params[key] && params[key] !== 'All' ? params[key] : undefined);

  const mainManagedCategories = React.useMemo(
    () => managedCategories.filter((c) => !c.type || c.type === 'category'),
    [managedCategories]
  );

  // Categories the catalog uses but the Categories tab does not manage
  const unmanagedCategories = React.useMemo(() => {
    const managed = new Set(mainManagedCategories.flatMap((c) => [norm(c.name), norm(c.slug)]));
    const extras = new Map<string, Facet>();
    catalog.forEach((p) => {
      const raw = (p.category || '').trim();
      if (!raw || managed.has(norm(raw))) return;
      const existing = extras.get(norm(raw));
      if (existing) existing.count += 1;
      else extras.set(norm(raw), { value: raw, count: 1 });
    });
    return Array.from(extras.values()).sort((a, b) => b.count - a.count);
  }, [mainManagedCategories, catalog]);

  const categoryOptions = [
    ...mainManagedCategories.map((cat) => ({
      value: cat.name,
      count: catalog.filter((p) => norm(p.category) === norm(cat.name) || norm(p.category) === norm(cat.slug)).length
    })),
    ...unmanagedCategories.map((c) => ({ value: c.value, count: c.count }))
  ].filter((o) => o.count > 0 || norm(params.category) === norm(o.value));

  const priceOptions = facets.prices.map((b) => ({ value: b.value, label: b.label, count: b.count }));
  const priceLabel = facets.prices.find((b) => b.value === params.price)?.label;
  const swatchColors = facets.colors.filter((c) => c.hex);
  const plainColors = facets.colors.filter((c) => !c.hex);

  return (
    <div>
      {categoryOptions.length > 0 && (
        <FilterSection title="Category" icon={<Grid2X2 className="h-4 w-4" />} selected={has('category')} defaultOpen onClear={clear('category')}>
          <OptionList options={categoryOptions} isOn={on('category')} onToggle={toggle('category')} />
        </FilterSection>
      )}

      {priceOptions.length > 0 && (
        <FilterSection title="Price" icon={<Wallet className="h-4 w-4" />} selected={has('price') ? priceLabel : undefined} defaultOpen onClear={clear('price')}>
          <ChipGroup options={priceOptions} isOn={(v) => params.price === v} onToggle={(v) => setParam('price', params.price === v ? 'All' : v)} />
        </FilterSection>
      )}

      {facets.colors.length > 0 && (
        <FilterSection title="Colour" icon={<Palette className="h-4 w-4" />} selected={has('color')} defaultOpen onClear={clear('color')}>
          {swatchColors.length > 0 && <SwatchGrid options={swatchColors} isOn={on('color')} onToggle={toggle('color')} />}
          {plainColors.length > 0 && (
            <div className={swatchColors.length > 0 ? 'mt-3' : ''}>
              <ChipGroup options={plainColors} isOn={on('color')} onToggle={toggle('color')} />
            </div>
          )}
        </FilterSection>
      )}

      {facets.occasions.length > 0 && (
        <FilterSection title="Occasion" icon={<Tag className="h-4 w-4" />} selected={has('occasion')} defaultOpen onClear={clear('occasion')}>
          <OptionList options={facets.occasions} isOn={on('occasion')} onToggle={toggle('occasion')} />
        </FilterSection>
      )}

      {facets.sizes.length > 0 && (
        <FilterSection title="Size" icon={<Ruler className="h-4 w-4" />} selected={has('size')} onClear={clear('size')}>
          <ChipGroup options={facets.sizes} isOn={on('size')} onToggle={toggle('size')} />
        </FilterSection>
      )}

      {facets.workTypes.length > 0 && (
        <FilterSection title="Work type" icon={<Shirt className="h-4 w-4" />} selected={has('work')} onClear={clear('work')}>
          <OptionList options={facets.workTypes} isOn={on('work')} onToggle={toggle('work')} />
        </FilterSection>
      )}

      {facets.materials.length > 0 && (
        <FilterSection title="Material" icon={<Layers className="h-4 w-4" />} selected={has('material')} onClear={clear('material')}>
          <OptionList options={facets.materials} isOn={on('material')} onToggle={toggle('material')} />
        </FilterSection>
      )}

      {facets.weathers.length > 0 && (
        <FilterSection title="Season" icon={<Sun className="h-4 w-4" />} selected={has('weather')} onClear={clear('weather')}>
          <ChipGroup options={facets.weathers} isOn={on('weather')} onToggle={toggle('weather')} />
        </FilterSection>
      )}
    </div>
  );
}

// ─── Storefront pagination footer ────────────────────────────────────────────

function ShopLoadMore({
  showing,
  total,
  hasMore,
  onLoadMore,
}: {
  showing: number;
  total: number;
  hasMore: boolean;
  onLoadMore: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 pt-4" aria-label="Catalog pagination">
      <span className="text-[11px] font-mono text-stone-500">
        Showing 1–{showing} of {total} {total === 1 ? 'design' : 'designs'}
      </span>

      {hasMore ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="px-8 py-3 bg-[#2B2112] hover:bg-[#3F3016] text-white text-xs font-bold uppercase tracking-wider rounded-full shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center gap-2"
        >
          <span className="hidden sm:inline">Load More Designs</span>
          <span className="sm:hidden">Load More</span>
          <span className="px-2 py-0.5 bg-white/20 rounded-full font-mono text-[10px] normal-case tracking-normal">
            {total - showing} left
          </span>
        </button>
      ) : (
        total > SHOP_PAGE_SIZE && (
          <span className="text-[11px] text-stone-400 italic">
            ✦ You&apos;ve reached the end of this collection
          </span>
        )
      )}

      {/* Thin progress bar — how much of the filtered set is on screen */}
      <div className="w-40 h-1 bg-stone-200 rounded-full overflow-hidden" aria-hidden>
        <div
          className="h-full bg-[#2B2112] rounded-full transition-all duration-300"
          style={{ width: `${total === 0 ? 0 : Math.min(100, (showing / total) * 100)}%` }}
        />
      </div>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

/** URL param → human label, for the active-filter chips. */
const FILTER_LABELS: Record<string, string> = {
  q: 'Search',
  category: 'Category',
  subCategory: 'Subcategory',
  work: 'Work',
  occasion: 'Occasion',
  material: 'Material',
  weather: 'Season',
  color: 'Color',
  size: 'Size',
  price: 'Price',
  wishlist: 'Wishlist'
};

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { trackEvent } = useAnalytics();
  const { wishlist, products, isLoadingProducts, productsError, refreshProductsFromApi } = useCart();

  // Read URL query params
  const qParam = searchParams.get('q') || '';
  const catParam = searchParams.get('category') || 'All';
  const subCategoryParam = searchParams.get('subCategory') || 'All';
  const workParam = searchParams.get('work') || 'All';
  const occasionParam = searchParams.get('occasion') || 'All';
  const matParam = searchParams.get('material') || 'All';
  const colorParam = searchParams.get('color') || 'All';
  const weatherParam = searchParams.get('weather') || 'All';
  const sizeParam = searchParams.get('size') || 'All';
  const priceParam = searchParams.get('price') || 'All';
  const sortParam = searchParams.get('sort') || 'recommended';
  const wishlistParam = searchParams.get('wishlist') === 'true';
  const pageParam = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // The catalog. Seeded server-side by the root layout, so it is already
  // populated on first paint — no seed-array fallback anywhere.
  const catalog = products;

  // Managed Categories — live from /api/categories, seed data as offline fallback
  const { categories: managedCategories } = useCategories({ fallback: INITIAL_CATEGORIES });

  // Every filter option, derived from the products actually in the store, with
  // real counts. One pass, recomputed only when the catalog changes.
  const facets: Facets = React.useMemo(
    () => ({
      colors: colorFacets(catalog),
      workTypes: scalarFacets(catalog, 'workType'),
      occasions: scalarFacets(catalog, 'occasion'),
      materials: scalarFacets(catalog, 'material'),
      weathers: scalarFacets(catalog, 'weather'),
      sizes: sizeFacets(catalog),
      prices: priceBands(catalog)
    }),
    [catalog]
  );

  // Update one or many params in a single navigation. Any filter/sort change
  // implicitly resets paging — the URL never keeps a stale page alongside a
  // new result set.
  const setParams = React.useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([key, value]) => {
        if (value === 'All' || value === '' || value === 'recommended' || value === 'false') {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      });
      if (!('page' in patch)) next.delete('page');
      const qs = next.toString();
      router.push(qs ? `/shop?${qs}` : '/shop', { scroll: false });
    },
    [router, searchParams]
  );

  const setParam = React.useCallback(
    (key: string, value: string) => setParams({ [key]: value }),
    [setParams]
  );

  const handleResetFilters = () => router.push('/shop', { scroll: false });

  // Filtered dataset
  const filteredProducts = React.useMemo(() => {
    const [rawMin, rawMax] = priceParam === 'All' ? [] : priceParam.split('-');
    const minPrice = rawMin ? Number(rawMin) : undefined;
    const maxPrice = rawMax ? Number(rawMax) : undefined;

    let list = filterProducts(catalog, {
      category: catParam,
      subCategory: subCategoryParam,
      workType: workParam,
      occasion: occasionParam,
      material: matParam,
      weather: weatherParam,
      color: colorParam,
      size: sizeParam,
      minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
      searchQuery: qParam
    });

    if (wishlistParam) {
      const wishlistIds = new Set(wishlist.map((w) => w.id));
      list = list.filter((p) => wishlistIds.has(p.id));
    }

    // Sort logic
    if (sortParam === 'price-low') {
      list.sort((a, b) => a.price - b.price);
    } else if (sortParam === 'price-high') {
      list.sort((a, b) => b.price - a.price);
    } else if (sortParam === 'rating') {
      list.sort((a, b) => (b.rating || 5) - (a.rating || 5));
    } else if (sortParam === 'newest') {
      list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    } else if (sortParam === 'discount') {
      list.sort((a, b) => (b.discountPercentage || 0) - (a.discountPercentage || 0));
    }

    return list;
  }, [
    catalog,
    catParam,
    subCategoryParam,
    workParam,
    occasionParam,
    matParam,
    weatherParam,
    colorParam,
    sizeParam,
    priceParam,
    qParam,
    wishlistParam,
    sortParam,
    wishlist
  ]);

  React.useEffect(() => {
    trackEvent('search_query', {
      search_term: qParam || 'catalog_browse',
      category: catParam,
      color: colorParam,
      results_count: filteredProducts.length
    });
  }, [qParam, catParam, colorParam, filteredProducts.length, trackEvent]);

  // Active filters, as removable chips
  const activeChips = React.useMemo(() => {
    const entries: { key: string; label: string; value: string }[] = [];
    const push = (key: string, value: string) => {
      if (value && value !== 'All') entries.push({ key, label: FILTER_LABELS[key] || key, value });
    };

    push('q', qParam);
    push('category', catParam);
    push('subCategory', subCategoryParam);
    push('work', workParam);
    push('occasion', occasionParam);
    push('material', matParam);
    push('weather', weatherParam);
    push('color', colorParam);
    push('size', sizeParam);
    if (priceParam !== 'All') {
      const band = facets.prices.find((b) => b.value === priceParam);
      entries.push({ key: 'price', label: 'Price', value: band?.label || priceParam });
    }
    if (wishlistParam) entries.push({ key: 'wishlist', label: 'Wishlist', value: 'Saved items' });

    return entries;
  }, [
    qParam,
    catParam,
    subCategoryParam,
    workParam,
    occasionParam,
    matParam,
    weatherParam,
    colorParam,
    sizeParam,
    priceParam,
    wishlistParam,
    facets.prices
  ]);

  const hasActiveFilters = activeChips.length > 0;

  // ── Load-more paging ──────────────────────────────────────────────────
  // The catalog itself stays client-side (facets need it), but only the first
  // 12 ProductCards mount initially — "Load More" appends the next batch so
  // the DOM grows only as the shopper asks. The URL `page` param is the loaded
  // depth (page=2 ⇒ 24 visible), so links stay shareable and back/forward
  // still work; any filter change resets to one page.
  const totalFiltered = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / SHOP_PAGE_SIZE));
  const loadedPages = Math.min(pageParam, totalPages);
  const visibleCount = Math.min(loadedPages * SHOP_PAGE_SIZE, totalFiltered);
  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < totalFiltered;

  const handleLoadMore = () => {
    // No scroll: the viewport stays put and the new batch appears right where
    // the button was (which moves down with the appended cards).
    setParam('page', String(loadedPages + 1));
  };

  const panelParams = {
    category: catParam,
    subCategory: subCategoryParam,
    work: workParam,
    occasion: occasionParam,
    material: matParam,
    weather: weatherParam,
    color: colorParam,
    size: sizeParam,
    price: priceParam
  };

  const isEmptyCatalog = catalog.length === 0;
  const isBusy = isLoadingProducts && isEmptyCatalog;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 pb-32 lg:pb-12 text-stone-900">
      {/* Title */}
      <div className="text-center sm:text-left">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8A6510] sm:text-xs">
          <Sparkles className="h-3.5 w-3.5 text-[#C99A2E]" /> The collection
        </span>
        <h1 className="mt-1.5 font-serif text-[28px] font-semibold tracking-tight text-[#2B2112] sm:text-4xl">
          {occasionParam !== 'All' ? occasionParam : catParam === 'All' ? 'Complete Collection' : `${catParam} Collection`}
        </h1>
      </div>

      {/* Toolbar: result count, filters (phone) and sort — sticks under the header on phones */}
      <div className="sticky top-[60px] z-30 -mx-4 border-y border-[#EFE6CC] bg-white/95 px-4 py-2.5 backdrop-blur-md sm:top-[80px] sm:mx-0 sm:rounded-full sm:border sm:px-5 lg:static lg:py-2">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-[12px] text-[#2B2112]/60 sm:text-sm">
            {isBusy ? (
              'Loading the catalog…'
            ) : (
              <>
                <strong className="font-semibold text-[#2B2112]">{totalFiltered}</strong>
                <span className="hidden min-[400px]:inline"> {totalFiltered === 1 ? 'design' : 'designs'}</span>
                {qParam && (
                  <span>
                    {' '}for &quot;<strong className="text-[#8A6510]">{qParam}</strong>&quot;
                  </span>
                )}
              </>
            )}
          </p>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setIsMobileFilterOpen(true)}
              className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-[#2B2112] px-4 text-xs font-semibold text-[#F4DE9A] transition-colors hover:bg-[#3F3016] active:scale-95 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {hasActiveFilters && (
                <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E0B04A] px-1 text-[10px] font-bold text-[#2B2112]">{activeChips.length}</span>
              )}
            </button>

            <label className="relative flex items-center">
              <span className="sr-only">Sort by</span>
              <select
                value={sortParam}
                onChange={(e) => setParam('sort', e.target.value)}
                className="min-h-[40px] cursor-pointer appearance-none rounded-full border border-[#E6D9AE] bg-white py-0 pl-4 pr-9 text-xs font-medium text-[#2B2112] focus:border-[#C99A2E] focus:outline-none"
              >
                <option value="recommended">Recommended</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="rating">Top Rated</option>
                <option value="newest">New Arrivals</option>
                <option value="discount">Biggest Discount</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-[#2B2112]/60" />
            </label>
          </div>
        </div>
      </div>

      {/* Catalog read failed — say so instead of showing an empty grid. */}
      {productsError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-800">
          <p className="text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            The catalog could not be loaded{isEmptyCatalog ? '' : ' — showing the last known products'}. {productsError}
          </p>
          <button
            onClick={() => refreshProductsFromApi()}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold uppercase tracking-wider rounded-full transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* Active filter chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={`${chip.key}:${chip.value}`}
              onClick={() => setParam(chip.key, chip.key === 'wishlist' ? 'false' : 'All')}
              className="flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E0B04A]/60 bg-[#FBF3DF] py-1 pl-3 pr-2 text-[12px] font-medium text-[#2B2112] transition-colors hover:bg-[#F6E9C4]"
            >
              <span className="text-[#8A6510]/80">{chip.label}:</span>
              <span className="truncate max-w-[10rem]">{chip.value}</span>
              <X className="w-3 h-3" />
            </button>
          ))}
          <button
            onClick={handleResetFilters}
            className="px-3 py-1.5 text-[11px] font-bold text-[#8A6510] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Clear all
          </button>
        </div>
      )}

      {/* Main Grid: Sidebar Filters + Products Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-[150px] max-h-[calc(100vh-170px)] overflow-y-auto rounded-2xl border border-[#EFE6CC] bg-white p-5 [scrollbar-width:thin]">
            <div className="mb-4 flex items-center justify-between border-b border-[#EFE6CC] pb-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#2B2112]">
                <SlidersHorizontal className="h-4 w-4 text-[#C99A2E]" /> Filters
              </h3>
              {hasActiveFilters && (
                <button onClick={handleResetFilters} className="flex cursor-pointer items-center gap-1 text-xs font-medium text-[#8A6510] hover:underline">
                  <RotateCcw className="h-3 w-3" /> Clear all
                </button>
              )}
            </div>

            {isEmptyCatalog ? (
              <p className="px-1 text-xs italic text-stone-400">Filters appear once the catalog has products.</p>
            ) : (
              <FilterPanel
                facets={facets}
                catalog={catalog}
                managedCategories={managedCategories}
                params={panelParams}
                setParam={setParam}
                setParams={setParams}
              />
            )}
          </div>
        </aside>

        {/* Products Grid Section */}
        <main className="lg:col-span-9 space-y-6">
          {isBusy ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="animate-pulse space-y-3">
                  <div className="aspect-[3/4] bg-stone-200 rounded-2xl" />
                  <div className="h-3 bg-stone-200 rounded-full w-3/4" />
                  <div className="h-3 bg-stone-200 rounded-full w-1/3" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                {visibleProducts.map((prod) => (
                  <ProductCard key={prod.id} product={prod} selectedColor={colorParam !== 'All' ? colorParam : undefined} />
                ))}
              </div>

              <ShopLoadMore
                showing={visibleCount}
                total={totalFiltered}
                hasMore={hasMore}
                onLoadMore={handleLoadMore}
              />
            </>
          ) : (
            <div className="py-20 text-center bg-white rounded-3xl border border-[#EBD9A0] p-8 space-y-4 shadow-xs">
              <div className="w-16 h-16 bg-[#FFF9EA] rounded-full flex items-center justify-center mx-auto text-[#8A6510]">
                <Sparkles className="w-8 h-8" />
              </div>
              {isEmptyCatalog ? (
                <>
                  <h3 className="text-lg font-bold text-stone-900">The collection is being prepared</h3>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto">
                    No designs have been published yet. Please check back shortly.
                  </p>
                </>
              ) : (
                <>
                  <h3 className="text-lg font-bold text-stone-900">No designs match your active filters</h3>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto">
                    Try removing a filter above or resetting your search to discover more items.
                  </p>
                  <button
                    onClick={handleResetFilters}
                    className="px-6 py-2.5 bg-[#2B2112] hover:bg-[#3F3016] text-white font-bold text-xs uppercase tracking-wider rounded-full transition-colors shadow-sm cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Filter Drawer Modal — same panel as desktop, so the two can
          never drift apart the way the old hardcoded category list did. */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button aria-label="Close filters" onClick={() => setIsMobileFilterOpen(false)} className="absolute inset-0 bg-[#2B2112]/55 backdrop-blur-[2px]" />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-[28px] bg-white shadow-[0_-20px_50px_-20px_rgba(43,33,18,0.5)] animate-in slide-in-from-bottom duration-300">
            <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6D9AE]" />
            <div className="flex shrink-0 items-center justify-between px-5 pb-3 pt-3">
              <h3 className="font-serif text-xl text-[#2B2112]">Filters</h3>
              <button onClick={() => setIsMobileFilterOpen(false)} aria-label="Close" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#2B2112]/60 hover:bg-[#FBF3DF]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-4">
              {isEmptyCatalog ? (
                <p className="text-xs italic text-stone-400">Filters appear once the catalog has products.</p>
              ) : (
                <FilterPanel
                  facets={facets}
                  catalog={catalog}
                  managedCategories={managedCategories}
                  params={panelParams}
                  setParam={setParam}
                  setParams={setParams}
                />
              )}
            </div>

            <div className="flex shrink-0 gap-3 border-t border-[#EFE6CC] bg-white px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
              <button
                onClick={() => {
                  handleResetFilters();
                  setIsMobileFilterOpen(false);
                }}
                className="min-h-[48px] flex-1 cursor-pointer rounded-full border border-[#E0B04A]/60 text-sm font-medium text-[#2B2112]"
              >
                Reset
              </button>
              <button
                onClick={() => setIsMobileFilterOpen(false)}
                className="min-h-[48px] flex-[1.6] cursor-pointer rounded-full bg-[#2B2112] text-sm font-medium tracking-wide text-[#F4DE9A]"
              >
                Show {filteredProducts.length} {filteredProducts.length === 1 ? 'design' : 'designs'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShopClient() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-stone-500">Loading catalog...</div>}>
      <ShopContent />
    </Suspense>
  );
}
