'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  Minus,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Package,
  AlertTriangle,
  PackageX,
  PackageCheck,
  Warehouse,
  X,
  Eye,
  ExternalLink,
  MoreVertical,
  Copy,
  Download,
  Tag,
  Truck,
  Layers
} from 'lucide-react';
import { Product } from '@/data/products';
import { useCategories } from '@/lib/useCategories';
import { formatCurrency, hasComboOffer } from '@/lib/utils';
import { SmartImage } from '@/components/ui/SmartImage';

interface ProductsTabProps {
  onOpenAddModal: () => void;
  onOpenEditModal: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onUpdateStock: (id: string, newStock: number) => void;
  onDuplicateProduct?: (product: Product) => Promise<boolean>;
  onBulkDelete?: (ids: string[]) => Promise<void>;
  /** Global search from the admin header — merged with the local search box. */
  searchQuery: string;
  /** Context catalog-feed length; a change refetches the page. */
  productsFeedCount: number;
  /** Bumped by the provider after any catalog write (save/delete/seed). */
  catalogVersion: number;
}

interface ProductsPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

interface ProductsCounts {
  categories: Record<string, number>;
  subCategories: Record<string, Record<string, number>>;
}

interface ProductsStats {
  total: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  inventoryValue: number;
  totalUnits: number;
}

type SortKey = 'newest' | 'name' | 'price' | 'stock' | 'rating';
type SortDir = 'asc' | 'desc';
type StockFilter = 'all' | 'in' | 'low' | 'out';

const PAGE_SIZE_OPTIONS = [12, 24, 48];
const LOW_STOCK = 5;

const SORT_OPTIONS: { key: SortKey; dir: SortDir; label: string }[] = [
  { key: 'newest', dir: 'desc', label: 'Newest first' },
  { key: 'name', dir: 'asc', label: 'Name A–Z' },
  { key: 'price', dir: 'desc', label: 'Price: high to low' },
  { key: 'price', dir: 'asc', label: 'Price: low to high' },
  { key: 'stock', dir: 'asc', label: 'Stock: lowest first' },
  { key: 'rating', dir: 'desc', label: 'Top rated' }
];

/* ───────────────────────── helpers ───────────────────────── */

function stockState(stock: number): { label: string; tone: string; dot: string } {
  if (stock <= 0) return { label: 'Out of stock', tone: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' };
  if (stock < LOW_STOCK) return { label: 'Low stock', tone: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' };
  return { label: 'In stock', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' };
}

function marginOf(p: Product): number | null {
  if (!p.buyingPrice || p.buyingPrice <= 0 || !p.price) return null;
  return ((p.price - p.buyingPrice) / p.price) * 100;
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function pageWindow(current: number, total: number, span = 5): (number | '…')[] {
  if (total <= span + 2) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.max(2, current - Math.floor((span - 2) / 2));
  const end = Math.min(total - 1, start + span - 3);
  const middle: number[] = [];
  for (let p = start; p <= end; p++) middle.push(p);
  return [1, start > 2 ? '…' : null, ...middle, end < total - 1 ? '…' : null, total].filter(
    (p): p is number | '…' => p !== null
  );
}

/* ───────────────────────── small components ───────────────────────── */

function StatusCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  active,
  onClick
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sub?: string;
  tone: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, 'aria-pressed': active } : {})}
      className={`text-left rounded-2xl border p-4 flex items-center gap-3.5 transition-all ${
        onClick ? 'cursor-pointer hover:shadow-sm' : ''
      } ${active ? 'border-stone-900 ring-1 ring-stone-900 bg-white' : 'border-stone-200 bg-white hover:border-stone-300'}`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="w-5 h-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">{label}</span>
        <span className="block font-mono text-xl font-black leading-tight text-stone-900">{value}</span>
        {sub && <span className="block text-[11px] text-stone-500 truncate">{sub}</span>}
      </span>
    </Tag>
  );
}

function SortableHeader({
  label,
  sortKey,
  activeKey,
  dir,
  onSort,
  align = 'left'
}: {
  label: string;
  sortKey: SortKey;
  activeKey: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
  align?: 'left' | 'right';
}) {
  const isActive = activeKey === sortKey;
  return (
    <th className={`py-3 px-3 font-semibold whitespace-nowrap ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer ${isActive ? 'text-stone-900' : ''}`}
      >
        <span>{label}</span>
        {isActive ? (
          dir === 'asc' ? <ArrowUp className="w-3 h-3 text-[#9B050B]" /> : <ArrowDown className="w-3 h-3 text-[#9B050B]" />
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-30" />
        )}
      </button>
    </th>
  );
}

/** −  [ 12 ]  +  — type a number or tap the buttons; commits on blur / Enter. */
function StockControl({ stock, onCommit }: { stock: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(stock);
  const commit = () => {
    if (draft === null) return;
    const n = Math.max(0, Math.floor(Number(draft)));
    setDraft(null);
    if (Number.isFinite(n) && n !== stock) onCommit(n);
  };
  const st = stockState(stock);
  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onCommit(Math.max(0, stock - 1))}
        disabled={stock <= 0}
        aria-label="Decrease stock"
        className="h-7 w-7 flex items-center justify-center rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
      >
        <Minus className="w-3 h-3" />
      </button>
      <input
        inputMode="numeric"
        value={shown}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') setDraft(null);
        }}
        aria-label="Stock quantity"
        className={`h-7 w-12 rounded-lg border text-center font-mono text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-stone-900/30 ${st.tone}`}
      />
      <button
        type="button"
        onClick={() => onCommit(stock + 1)}
        aria-label="Increase stock"
        className="h-7 w-7 flex items-center justify-center rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 cursor-pointer"
      >
        <Plus className="w-3 h-3" />
      </button>
    </div>
  );
}

function OfferBadges({ p }: { p: Product }) {
  const combo = hasComboOffer(p);
  const fd = Number(p.freeDeliveryQuantity) || 0;
  const vars = p.variations?.length ?? 0;
  if (!combo && fd <= 0 && vars === 0) return <span className="text-[11px] text-stone-300">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {combo && (
        <span title="Quantity combo discount active" className="inline-flex items-center gap-1 rounded-md border border-[#F8D2D5] bg-[#FDF2F3] px-1.5 py-0.5 text-[10px] font-bold text-[#A80C14]">
          <Tag className="w-3 h-3" /> Combo
        </span>
      )}
      {fd > 0 && (
        <span
          title={combo ? 'Free delivery is set but hidden on the storefront while a combo offer is active' : `Free delivery when buying ${fd}+`}
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
            combo ? 'border-stone-200 bg-stone-50 text-stone-400 line-through' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <Truck className="w-3 h-3" /> {fd}+
        </span>
      )}
      {vars > 0 && (
        <span title="Color/size variations" className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-bold text-stone-600">
          <Layers className="w-3 h-3" /> {vars}
        </span>
      )}
    </div>
  );
}

function RowMenu({
  p,
  onEdit,
  onDuplicate,
  onDelete
}: {
  p: Product;
  onEdit: () => void;
  onDuplicate?: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') setOpen(false);
        return;
      }
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const item = 'w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs font-semibold hover:bg-stone-50 cursor-pointer';
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${p.name}`}
        className="h-8 w-8 flex items-center justify-center rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-9 z-30 w-52 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-xl">
          <button role="menuitem" className={item} onClick={() => { setOpen(false); onEdit(); }}>
            <Pencil className="w-3.5 h-3.5 text-stone-500" /> Edit product
          </button>
          {onDuplicate && (
            <button role="menuitem" className={item} onClick={() => { setOpen(false); onDuplicate(); }}>
              <Copy className="w-3.5 h-3.5 text-stone-500" /> Duplicate
            </button>
          )}
          <Link role="menuitem" href={`/admin/products/${p.id}`} className={item}>
            <Eye className="w-3.5 h-3.5 text-stone-500" /> Details &amp; orders
          </Link>
          <Link role="menuitem" href={`/product/${p.slug}`} target="_blank" rel="noopener noreferrer" className={item}>
            <ExternalLink className="w-3.5 h-3.5 text-stone-500" /> View on store
          </Link>
          <Link role="menuitem" href={`/landing/${p.slug}`} target="_blank" rel="noopener noreferrer" className={item}>
            <ExternalLink className="w-3.5 h-3.5 text-stone-500" /> Landing page
          </Link>
          <div className="my-1 border-t border-stone-100" />
          <button role="menuitem" className={`${item} text-rose-700 hover:bg-rose-50`} onClick={() => { setOpen(false); onDelete(); }}>
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function Thumb({ p, size = 'md' }: { p: Product; size?: 'md' | 'lg' }) {
  const cover = p.images?.[0];
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100 ${size === 'lg' ? 'h-20 w-16' : 'h-14 w-11'}`}>
      {cover ? (
        <SmartImage src={cover} alt={p.name} fill sizes={size === 'lg' ? '64px' : '44px'} className="object-cover" />
      ) : (
        <Package className="absolute inset-0 m-auto h-5 w-5 text-stone-300" />
      )}
    </div>
  );
}

/* ───────────────────────── main ───────────────────────── */

export function ProductsTab({
  onOpenAddModal,
  onOpenEditModal,
  onDeleteProduct,
  onUpdateStock,
  onDuplicateProduct,
  onBulkDelete,
  searchQuery,
  productsFeedCount,
  catalogVersion
}: ProductsTabProps) {
  const [localQuery, setLocalQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSubCategory, setSelectedSubCategory] = useState('All');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('newest');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<ProductsPagination>({ page: 1, pageSize: PAGE_SIZE_OPTIONS[0], totalItems: 0, totalPages: 1 });
  const [counts, setCounts] = useState<ProductsCounts | null>(null);
  const [stats, setStats] = useState<ProductsStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const { categories: managedCategories } = useCategories();
  const effectiveQuery = searchQuery || localQuery;

  const buildParams = useCallback(
    () =>
      new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        category: selectedCategory,
        subCategory: selectedSubCategory,
        stock: stockFilter,
        query: debouncedQuery,
        sort: sortKey,
        dir: sortDir
      }),
    [page, pageSize, selectedCategory, selectedSubCategory, stockFilter, debouncedQuery, sortKey, sortDir]
  );

  const fetchProducts = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/products?${buildParams()}`, { signal, cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
        setProducts(data.products || []);
        setPagination(data.pagination);
        setCounts(data.counts);
        setStats(data.stats);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error('[ProductsTab] fetch failed', err);
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [buildParams]
  );

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetchProducts flips isLoading synchronously before its first await
    fetchProducts(controller.signal);
    return () => controller.abort();
  }, [fetchProducts]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(effectiveQuery), 300);
    return () => clearTimeout(t);
  }, [effectiveQuery]);

  const lastFeedCountRef = useRef(productsFeedCount);
  const lastCatalogVersionRef = useRef(catalogVersion);
  useEffect(() => {
    const countChanged = lastFeedCountRef.current !== productsFeedCount;
    const versionChanged = lastCatalogVersionRef.current !== catalogVersion;
    if (!countChanged && !versionChanged) return;
    lastFeedCountRef.current = productsFeedCount;
    lastCatalogVersionRef.current = catalogVersion;
    fetchProducts();
  }, [productsFeedCount, catalogVersion, fetchProducts]);

  // Keyboard: "/" focuses search, Esc clears the selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape' && !typing) setSelected(new Set());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Any change to what is listed invalidates the selection.
  const resetSelection = () => setSelected(new Set());

  const applyLocalQuery = (v: string) => { setLocalQuery(v); setPage(1); resetSelection(); };
  const applyCategory = (c: string) => { setSelectedCategory(c); setSelectedSubCategory('All'); setPage(1); resetSelection(); };
  const applySubCategory = (s: string) => { setSelectedSubCategory(s); setPage(1); resetSelection(); };
  const applyStockFilter = (s: StockFilter) => { setStockFilter(s); setPage(1); resetSelection(); };
  const applyPageSize = (n: number) => { setPageSize(n); setPage(1); resetSelection(); };
  const goToPage = (p: number) => { setPage(p); resetSelection(); };
  const applySort = (key: SortKey, dir: SortDir) => { setSortKey(key); setSortDir(dir); setPage(1); resetSelection(); };
  const handleSort = (key: SortKey) => {
    if (key === sortKey) applySort(key, sortDir === 'asc' ? 'desc' : 'asc');
    else applySort(key, key === 'name' ? 'asc' : 'desc');
  };
  const clearAll = () => {
    setLocalQuery('');
    setSelectedCategory('All');
    setSelectedSubCategory('All');
    setStockFilter('all');
    setPage(1);
    resetSelection();
  };

  const handleStock = async (id: string, newStock: number) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: newStock } : p)));
    await onUpdateStock(id, Math.max(0, newStock));
  };

  const categoryPills = useMemo(() => {
    const names = managedCategories.map((c) => c.name);
    const fromCounts = Object.keys(counts?.categories || {});
    return Array.from(new Set([...names, ...fromCounts]));
  }, [managedCategories, counts]);

  const subCategoryPills = useMemo(() => {
    if (selectedCategory === 'All') return [];
    const managed = managedCategories.find((c) => c.name === selectedCategory)?.subCategories?.map((s) => s.name) ?? [];
    const fromCounts = Object.keys(counts?.subCategories?.[selectedCategory] || {});
    return Array.from(new Set([...managed, ...fromCounts]));
  }, [managedCategories, counts, selectedCategory]);

  const filtersActive = Boolean(effectiveQuery.trim()) || selectedCategory !== 'All' || stockFilter !== 'all';
  const showSkeleton = isLoading && products.length === 0;
  const showEmpty = !isLoading && products.length === 0;
  const allOnPageSelected = products.length > 0 && products.every((p) => selected.has(p.id));

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allOnPageSelected ? new Set() : new Set(products.map((p) => p.id)));

  const bulkDelete = async () => {
    const ids = [...selected];
    if (onBulkDelete) await onBulkDelete(ids);
    else for (const id of ids) await onDeleteProduct(id);
    resetSelection();
  };

  const exportCsv = () => {
    const rows = products.filter((p) => selected.size === 0 || selected.has(p.id));
    const header = ['Name', 'Code', 'Category', 'Price', 'Buying price', 'Stock', 'Combo', 'Free delivery qty'];
    const csv = [header, ...rows.map((p) => [p.name, p.code, p.category, p.price, p.buyingPrice ?? '', p.stock ?? '', hasComboOffer(p) ? 'yes' : '', p.freeDeliveryQuantity ?? ''])]
      .map((r) => r.map(csvCell).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const duplicate = (p: Product) => onDuplicateProduct?.(p);

  /* ───── rows ───── */

  const tableRow = (p: Product) => {
    const stock = p.stock ?? 10;
    const st = stockState(stock);
    const margin = marginOf(p);
    const isSel = selected.has(p.id);
    return (
      <tr key={p.id} className={`group transition-colors ${isSel ? 'bg-amber-50/50' : 'hover:bg-stone-50'}`}>
        <td className="py-3 pl-4 pr-1 w-10">
          <input
            type="checkbox"
            checked={isSel}
            onChange={() => toggleOne(p.id)}
            aria-label={`Select ${p.name}`}
            className="h-4 w-4 rounded border-stone-300 accent-stone-900 cursor-pointer"
          />
        </td>
        <td className="py-3 px-3">
          <div className="flex items-center gap-3 min-w-[240px]">
            <Thumb p={p} />
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onOpenEditModal(p)}
                className="block max-w-[260px] truncate text-left text-sm font-bold text-stone-900 hover:text-[#9B050B] cursor-pointer"
                title="Edit product"
              >
                {p.name}
              </button>
              <p className="mt-0.5 text-[11px] text-stone-500 truncate max-w-[260px]">
                {p.category}
                {p.subCategory ? ` · ${p.subCategory}` : ''}
                {p.code ? ` · ${p.code}` : ''}
              </p>
            </div>
          </div>
        </td>
        <td className="py-3 px-3 text-right whitespace-nowrap">
          <p className="font-mono text-sm font-bold tabular-nums">{formatCurrency(p.price)}</p>
          {p.originalPrice > p.price && <p className="font-mono text-[11px] text-stone-400 line-through tabular-nums">{formatCurrency(p.originalPrice)}</p>}
          {margin !== null ? (
            <span className={`mt-0.5 inline-block rounded px-1.5 py-px text-[10px] font-bold ${margin >= 30 ? 'bg-emerald-50 text-emerald-700' : margin >= 15 ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>
              {margin.toFixed(0)}% margin
            </span>
          ) : (
            <span className="mt-0.5 inline-block text-[10px] italic text-stone-400">no cost set</span>
          )}
        </td>
        <td className="py-3 px-3">
          <div className="space-y-1.5">
            <StockControl stock={stock} onCommit={(n) => handleStock(p.id, n)} />
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} /> {st.label}
            </p>
          </div>
        </td>
        <td className="py-3 px-3">
          <OfferBadges p={p} />
        </td>
        <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenEditModal(p)}
              className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-stone-200 bg-white px-3 text-xs font-bold text-stone-800 hover:bg-stone-900 hover:text-white hover:border-stone-900 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
            <RowMenu p={p} onEdit={() => onOpenEditModal(p)} onDuplicate={onDuplicateProduct ? () => duplicate(p) : undefined} onDelete={() => onDeleteProduct(p.id)} />
          </div>
        </td>
      </tr>
    );
  };

  const card = (p: Product) => {
    const stock = p.stock ?? 10;
    const st = stockState(stock);
    const margin = marginOf(p);
    const isSel = selected.has(p.id);
    const cover = p.images?.[0];
    return (
      <div key={p.id} className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white transition-all ${isSel ? 'border-stone-900 ring-1 ring-stone-900' : 'border-stone-200 hover:border-stone-300 hover:shadow-sm'}`}>
        <div className="relative aspect-[3/4] bg-stone-100">
          {cover ? (
            <SmartImage src={cover} alt={p.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1280px) 25vw, 20vw" className="object-cover" />
          ) : (
            <Package className="absolute inset-0 m-auto h-8 w-8 text-stone-300" />
          )}
          <label className="absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 shadow-xs cursor-pointer">
            <input type="checkbox" checked={isSel} onChange={() => toggleOne(p.id)} aria-label={`Select ${p.name}`} className="h-4 w-4 accent-stone-900 cursor-pointer" />
          </label>
          <span className={`absolute right-2.5 top-2.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.tone}`}>{stock <= 0 ? 'Out' : `${stock} left`}</span>
          <div className="absolute bottom-2.5 left-2.5 right-2.5">
            <OfferBadges p={p} />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2.5 p-3.5">
          <div className="min-w-0">
            <button type="button" onClick={() => onOpenEditModal(p)} className="block w-full truncate text-left text-sm font-bold hover:text-[#9B050B] cursor-pointer">
              {p.name}
            </button>
            <p className="truncate text-[11px] text-stone-500">{p.category}</p>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-base font-black">{formatCurrency(p.price)}</span>
            {margin !== null && <span className="text-[10px] font-bold text-stone-500">{margin.toFixed(0)}% margin</span>}
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 pt-1">
            <StockControl stock={stock} onCommit={(n) => handleStock(p.id, n)} />
            <RowMenu p={p} onEdit={() => onOpenEditModal(p)} onDuplicate={onDuplicateProduct ? () => duplicate(p) : undefined} onDelete={() => onDeleteProduct(p.id)} />
          </div>
        </div>
      </div>
    );
  };

  const pager = (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
      <span className="text-[11px] font-mono text-stone-500">
        {pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1}–{Math.min(pagination.page * pagination.pageSize, pagination.totalItems)} of {pagination.totalItems}
        {filtersActive && stats ? <span className="text-stone-400"> (filtered from {stats.total})</span> : null}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => goToPage(Math.max(1, page - 1))} disabled={pagination.page === 1} className="h-8 px-2.5 inline-flex items-center gap-0.5 rounded-lg border border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        {pagination.totalPages > 1 &&
          pageWindow(pagination.page, pagination.totalPages).map((n, idx) =>
            n === '…' ? (
              <span key={`e-${idx}`} className="px-1.5 text-xs text-stone-400">…</span>
            ) : (
              <button key={n} type="button" onClick={() => goToPage(n)} aria-current={n === pagination.page ? 'page' : undefined} className={`h-8 min-w-8 px-2 rounded-lg text-xs font-mono font-bold cursor-pointer ${n === pagination.page ? 'bg-stone-900 text-white' : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'}`}>
                {n}
              </button>
            )
          )}
        <button type="button" onClick={() => goToPage(Math.min(pagination.totalPages, page + 1))} disabled={pagination.page === pagination.totalPages} className="h-8 px-2.5 inline-flex items-center gap-0.5 rounded-lg border border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 text-stone-900 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold">Products</h2>
          <p className="mt-1 text-xs text-stone-500">
            {stats ? `${stats.total} products · ${stats.totalUnits} units in stock` : 'Manage your catalog, prices and stock'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 h-10 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-bold hover:bg-stone-50 cursor-pointer">
            <Download className="w-4 h-4" /> Export
          </button>
          <button type="button" onClick={onOpenAddModal} className="inline-flex items-center gap-2 h-10 rounded-xl bg-[#9B050B] hover:bg-[#800409] px-4 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer">
            <Plus className="w-4 h-4" /> Add product
          </button>
        </div>
      </div>

      {/* Status cards double as filters */}
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">
        <StatusCard icon={Package} label="All products" value={stats?.total ?? '—'} tone="bg-stone-100 text-stone-700" active={stockFilter === 'all'} onClick={() => applyStockFilter('all')} />
        <StatusCard icon={PackageCheck} label="In stock" value={stats?.inStock ?? '—'} sub={`${LOW_STOCK}+ units`} tone="bg-emerald-50 text-emerald-700" active={stockFilter === 'in'} onClick={() => applyStockFilter('in')} />
        <StatusCard icon={AlertTriangle} label="Low stock" value={stats?.lowStock ?? '—'} sub={`1–${LOW_STOCK - 1} units`} tone="bg-amber-50 text-amber-700" active={stockFilter === 'low'} onClick={() => applyStockFilter('low')} />
        <StatusCard icon={PackageX} label="Out of stock" value={stats?.outOfStock ?? '—'} sub="needs restocking" tone="bg-rose-50 text-rose-700" active={stockFilter === 'out'} onClick={() => applyStockFilter('out')} />
        <div className="col-span-2 xl:col-span-1">
          <StatusCard icon={Warehouse} label="Stock value" value={stats ? formatCurrency(stats.inventoryValue) : '—'} sub="price × units" tone="bg-stone-900 text-[#F2C76E]" />
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              ref={searchRef}
              type="text"
              value={localQuery}
              onChange={(e) => applyLocalQuery(e.target.value)}
              placeholder="Search by name, code, material, color…   ( / )"
              className="w-full h-10 pl-10 pr-9 rounded-xl border border-stone-200 bg-stone-50 text-sm placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/20 focus:border-stone-400"
            />
            {localQuery && (
              <button type="button" onClick={() => applyLocalQuery('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={`${sortKey}:${sortDir}`}
              onChange={(e) => {
                const [k, d] = e.target.value.split(':') as [SortKey, SortDir];
                applySort(k, d);
              }}
              aria-label="Sort products"
              className="h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-stone-900/20 cursor-pointer"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={`${o.key}:${o.dir}`} value={`${o.key}:${o.dir}`}>
                  {o.label}
                </option>
              ))}
            </select>
            <div className="inline-flex p-0.5 rounded-xl border border-stone-200 bg-stone-50" role="group" aria-label="View mode">
              {([['table', List, 'List view'], ['grid', LayoutGrid, 'Grid view']] as const).map(([mode, Icon, label]) => (
                <button key={mode} type="button" aria-pressed={viewMode === mode} aria-label={label} title={label} onClick={() => setViewMode(mode)} className={`h-9 w-9 flex items-center justify-center rounded-lg cursor-pointer ${viewMode === mode ? 'bg-stone-900 text-white' : 'text-stone-500 hover:text-stone-900'}`}>
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold scrollbar-none">
          {['All', ...categoryPills].map((cat) => {
            const count = cat === 'All' ? stats?.total ?? 0 : counts?.categories?.[cat] ?? 0;
            const on = selectedCategory === cat;
            return (
              <button key={cat} type="button" onClick={() => applyCategory(cat)} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors cursor-pointer ${on ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}>
                {cat} <span className={`ml-1 font-mono text-[10px] ${on ? 'text-white/70' : 'text-stone-400'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        {subCategoryPills.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-t border-stone-100 pt-3 text-[11px] font-bold scrollbar-none">
            <span className="pr-1 font-medium text-stone-400 whitespace-nowrap">Sub-category</span>
            {['All', ...subCategoryPills].map((sub) => {
              const count = sub === 'All' ? counts?.categories?.[selectedCategory] ?? 0 : counts?.subCategories?.[selectedCategory]?.[sub] ?? 0;
              const on = selectedSubCategory === sub;
              return (
                <button key={sub} type="button" onClick={() => applySubCategory(sub)} className={`whitespace-nowrap rounded-full px-3 py-1 cursor-pointer ${on ? 'bg-stone-800 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}>
                  {sub} <span className={`ml-1 font-mono text-[10px] ${on ? 'text-white/70' : 'text-stone-400'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {filtersActive && (
          <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3 text-[11px]">
            <span className="font-medium text-stone-400">Filtering:</span>
            {effectiveQuery.trim() && <span className="rounded-md bg-stone-100 px-2 py-1 font-semibold">&ldquo;{effectiveQuery.trim()}&rdquo;</span>}
            {selectedCategory !== 'All' && <span className="rounded-md bg-stone-100 px-2 py-1 font-semibold">{selectedCategory}</span>}
            {stockFilter !== 'all' && <span className="rounded-md bg-stone-100 px-2 py-1 font-semibold">{stockFilter === 'in' ? 'In stock' : stockFilter === 'low' ? 'Low stock' : 'Out of stock'}</span>}
            <button type="button" onClick={clearAll} className="ml-1 font-bold text-[#9B050B] hover:underline cursor-pointer">
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      {showSkeleton ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4 motion-safe:animate-pulse" aria-label="Loading products">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-14 w-11 rounded-xl bg-stone-200" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-2/5 rounded bg-stone-200" />
                <div className="h-2.5 w-1/4 rounded bg-stone-100" />
              </div>
              <div className="h-7 w-24 rounded-lg bg-stone-100" />
            </div>
          ))}
        </div>
      ) : showEmpty ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-16 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100">
            <Package className="w-6 h-6 text-stone-400" />
          </div>
          <div>
            <p className="text-sm font-bold">{filtersActive ? 'No products match' : 'Your catalog is empty'}</p>
            <p className="mt-1 text-xs text-stone-500">{filtersActive ? 'Try a different search or clear the filters.' : 'Add your first product to start selling.'}</p>
          </div>
          {filtersActive ? (
            <button type="button" onClick={clearAll} className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white cursor-pointer">
              <X className="w-3.5 h-3.5" /> Clear filters
            </button>
          ) : (
            <button type="button" onClick={onOpenAddModal} className="inline-flex items-center gap-1.5 rounded-xl bg-[#9B050B] px-4 py-2 text-xs font-bold text-white cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add product
            </button>
          )}
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${isLoading ? 'opacity-60 pointer-events-none' : ''}`}>
          {viewMode === 'table' ? (
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] uppercase tracking-wider text-stone-500">
                      <th className="py-3 pl-4 pr-1 w-10">
                        <input type="checkbox" checked={allOnPageSelected} onChange={toggleAll} aria-label="Select all on this page" className="h-4 w-4 rounded border-stone-300 accent-stone-900 cursor-pointer" />
                      </th>
                      <SortableHeader label="Product" sortKey="name" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                      <SortableHeader label="Price" sortKey="price" activeKey={sortKey} dir={sortDir} onSort={handleSort} align="right" />
                      <SortableHeader label="Stock" sortKey="stock" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                      <th className="py-3 px-3 font-semibold">Offers</th>
                      <th className="py-3 pl-3 pr-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">{products.map(tableRow)}</tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">{products.map(card)}</div>
          )}

          <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            {pager}
            <label className="flex items-center justify-end gap-2 text-[11px] text-stone-500">
              Rows per page
              <select value={pageSize} onChange={(e) => applyPageSize(Number(e.target.value))} className="h-8 rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs font-mono focus:outline-none cursor-pointer">
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div role="region" aria-label="Bulk actions" className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-white shadow-2xl">
          <span className="text-xs font-bold">
            <span className="font-mono text-[#F2C76E]">{selected.size}</span> selected
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button type="button" onClick={bulkDelete} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-bold cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
            <button type="button" onClick={resetSelection} aria-label="Clear selection" className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
