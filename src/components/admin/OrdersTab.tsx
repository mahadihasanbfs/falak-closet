'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Download,
  Printer,
  Phone,
  MessageCircle,
  PlusCircle,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  ShoppingBag,
  Clock,
  X,
  Loader2,
  Package,
  MapPin,
  Flame,
  ShieldAlert,
  Wallet,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Trash2,
  Truck
} from 'lucide-react';
import { OrderRecord } from '@/context/CartContext';
import { formatCurrency } from '@/lib/utils';
import { ORDER_STATUSES } from '@/lib/orderStatuses';
import { OrderDetailsModal } from '@/components/admin/OrderDetailsModal';
import { SmartImage } from '@/components/ui/SmartImage';
import { OrderStepper } from '@/components/admin/orders/OrderStepper';
import {
  OVERDUE_MS,
  ageLabel,
  needsAction,
  nextActionLabel,
  nextStatus,
  orderTimeMs,
  statusBadgeStyle,
  whatsappLink
} from '@/lib/orderFlow';

interface OrdersTabProps {
  onSelectOrderReceipt: (order: OrderRecord) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderRecord['status']) => void;
  onUpdatePaymentStatus: (orderId: string, paymentStatus: string) => void;
  onBulkUpdateStatus?: (orderIds: string[], status: OrderRecord['status']) => Promise<void>;
  onDeleteOrders?: (ids: string[]) => Promise<number>;
  onOpenCreateOrderModal?: () => void;
  /** Global search from the admin header — merged with the local search box. */
  searchQuery: string;
  /** Context order-feed length; a change (socket alert / POS order) refetches the page. */
  ordersFeedCount: number;
  /** Realtime arrivals (socket / POS) — prepended instantly, like the pre-pagination table. */
  incomingOrderSignal: { order: OrderRecord; seq: number } | null;
}

interface OrdersPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

interface OrdersCounts extends Record<string, number> {
  All: number;
  'Unverified Payments': number;
}

interface OrdersStats {
  totalOrders: number;
  pendingFulfillment: number;
  delivered: number;
  revenue: number;
}

type SortKey = 'date' | 'total';
type SortDir = 'asc' | 'desc';

const PAGE_SIZE_OPTIONS = [10, 20, 40];

/** Server-side filters. `urgent` tabs get an attention colour when they have orders. */
const TABS: { id: string; label: string; urgent?: 'rose' | 'amber' }[] = [
  { id: 'All', label: 'All orders' },
  { id: 'Unverified Payments', label: 'Verify payment', urgent: 'rose' },
  { id: 'Pending Payment', label: 'Pending payment', urgent: 'amber' },
  { id: 'Processing', label: 'Processing', urgent: 'amber' },
  { id: 'On Hold', label: 'On hold' },
  { id: 'Shipped', label: 'Shipped' },
  { id: 'Delivered', label: 'Delivered' },
  { id: 'Completed', label: 'Completed' },
  { id: 'Cancelled', label: 'Cancelled' },
  { id: 'Refunded', label: 'Refunded' },
  { id: 'Failed', label: 'Failed' }
];

/** Unique React key. Normally the order id, but a duplicated order number must not collide. */
const rowKey = (o: OrderRecord) => (o as OrderRecord & { _id?: string })._id ?? o.id;

const isManualBkash = (o: OrderRecord) => o.paymentMethod === 'bKash Send Money (Manual)';

// ─── Small building blocks ────────────────────────────────────────────────────

function StatTile({
  icon: Icon,
  label,
  value,
  sub,
  tone
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sub?: string;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{label}</p>
        <p className="font-mono text-xl font-black leading-tight text-stone-900">{value}</p>
        {sub && <p className="truncate text-[11px] text-stone-500">{sub}</p>}
      </div>
    </div>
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
    <th className={`px-3 py-3 font-semibold whitespace-nowrap ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <button type="button" onClick={() => onSort(sortKey)} className={`inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer ${isActive ? 'text-stone-900' : ''}`}>
        {label}
        {isActive ? dir === 'asc' ? <ArrowUp className="w-3 h-3 text-[#9B050B]" /> : <ArrowDown className="w-3 h-3 text-[#9B050B]" /> : <ArrowUpDown className="w-3 h-3 opacity-30" />}
      </button>
    </th>
  );
}

function pageWindow(current: number, total: number, span = 5): (number | '…')[] {
  if (total <= span + 2) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.max(2, current - Math.floor((span - 2) / 2));
  const end = Math.min(total - 1, start + span - 3);
  const middle: number[] = [];
  for (let p = start; p <= end; p++) middle.push(p);
  return [1, start > 2 ? '…' : null, ...middle, end < total - 1 ? '…' : null, total].filter((p): p is number | '…' => p !== null);
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function ItemThumbs({ order }: { order: OrderRecord }) {
  const items = order.items || [];
  const shown = items.slice(0, 3);
  const names = items.map((i) => i.product?.name || (i as { name?: string }).name || 'Item');
  return (
    <div className="flex items-center gap-2.5 min-w-[150px]">
      <div className="flex -space-x-2.5 shrink-0">
        {shown.map((it, i) => {
          const src = it.product?.images?.[0];
          return (
            <span key={i} className="relative h-10 w-8 overflow-hidden rounded-lg border-2 border-white bg-stone-100 ring-1 ring-stone-200">
              {src ? <SmartImage src={src} alt="" fill sizes="32px" className="object-cover" /> : <Package className="absolute inset-0 m-auto h-3.5 w-3.5 text-stone-300" />}
            </span>
          );
        })}
        {items.length > 3 && <span className="relative flex h-10 w-8 items-center justify-center rounded-lg border-2 border-white bg-stone-800 text-[10px] font-bold text-white ring-1 ring-stone-200">+{items.length - 3}</span>}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold text-stone-900">{items.reduce((s, i) => s + (i.quantity || 1), 0)} item{items.reduce((s, i) => s + (i.quantity || 1), 0) === 1 ? '' : 's'}</p>
        <p className="max-w-[150px] truncate text-[11px] text-stone-500" title={names.join(', ')}>
          {names.join(', ')}
        </p>
      </div>
    </div>
  );
}

// ─── Main Tab ─────────────────────────────────────────────────────────────────

export function OrdersTab({
  onSelectOrderReceipt,
  onUpdateOrderStatus,
  onUpdatePaymentStatus,
  onBulkUpdateStatus,
  onDeleteOrders,
  onOpenCreateOrderModal,
  searchQuery,
  ordersFeedCount,
  incomingOrderSignal
}: OrdersTabProps) {
  const [localQuery, setLocalQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [pagination, setPagination] = useState<OrdersPagination>({ page: 1, pageSize: PAGE_SIZE_OPTIONS[0], totalItems: 0, totalPages: 1 });
  const [counts, setCounts] = useState<OrdersCounts | null>(null);
  const [stats, setStats] = useState<OrdersStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const [detailsOrderId, setDetailsOrderId] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<string>('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const searchRef = useRef<HTMLInputElement>(null);

  // Pathao auto-sync state
  const [pathaoOn, setPathaoOn] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<number | null>(null);

  const effectiveQuery = searchQuery || localQuery;

  const buildParams = useCallback(
    (overrides?: { pageSize?: number }) =>
      new URLSearchParams({
        page: String(page),
        pageSize: String(overrides?.pageSize ?? pageSize),
        status: statusFilter,
        query: debouncedQuery,
        sort: sortKey,
        dir: sortDir
      }),
    [page, pageSize, statusFilter, debouncedQuery, sortKey, sortDir]
  );

  const fetchOrders = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/orders?${buildParams()}`, { signal, cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
        setOrders(data.orders || []);
        setPagination(data.pagination);
        setCounts(data.counts);
        setStats(data.stats);
        setNow(Date.now());
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error('[OrdersTab] fetch failed', err);
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [buildParams]
  );

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetchOrders flips isLoading synchronously before its first await
    fetchOrders(controller.signal);
    return () => controller.abort();
  }, [fetchOrders]);

  /** Pull live Pathao statuses and apply them; refreshes the list only when something changed. */
  const syncPathao = useCallback(
    async (manual = false) => {
      if (syncing || (!pathaoOn && !manual)) return;
      setSyncing(true);
      try {
        const res = await fetch('/api/admin/orders/sync-pathao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
        if (!data.configured) {
          setPathaoOn(false);
          if (manual) setSyncNote('Pathao is not configured on the server.');
          return;
        }
        setLastSynced(Date.now());
        if (data.updated > 0) {
          setSyncNote(`${data.updated} order${data.updated > 1 ? 's' : ''} updated from Pathao`);
          fetchOrders();
        } else if (manual) {
          setSyncNote(data.checked > 0 ? `Checked ${data.checked} shipment${data.checked > 1 ? 's' : ''} — all up to date` : 'No shipments in transit to check');
        }
        if (data.failed > 0 && manual) setSyncNote((n) => `${n ?? ''} (${data.failed} could not be checked)`.trim());
      } catch (err) {
        if (manual) setSyncNote(`Sync failed: ${(err as Error).message}`);
      } finally {
        setSyncing(false);
      }
    },
    [syncing, pathaoOn, fetchOrders]
  );

  // Auto-sync shortly after opening, then every 5 minutes while the tab is visible.
  const syncRef = useRef(syncPathao);
  useEffect(() => {
    syncRef.current = syncPathao;
  }, [syncPathao]);
  useEffect(() => {
    const first = setTimeout(() => void syncRef.current(), 2500);
    const every = setInterval(() => {
      if (document.visibilityState === 'visible') void syncRef.current();
    }, 5 * 60 * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(effectiveQuery), 300);
    return () => clearTimeout(t);
  }, [effectiveQuery]);

  // Keep "x minutes ago" honest while the tab stays open.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const lastFeedCountRef = useRef(ordersFeedCount);
  useEffect(() => {
    if (lastFeedCountRef.current === ordersFeedCount) return;
    lastFeedCountRef.current = ordersFeedCount;
    fetchOrders();
  }, [ordersFeedCount, fetchOrders]);

  const lastSignalSeqRef = useRef(incomingOrderSignal?.seq ?? 0);
  useEffect(() => {
    if (!incomingOrderSignal || incomingOrderSignal.seq === lastSignalSeqRef.current) return;
    lastSignalSeqRef.current = incomingOrderSignal.seq;

    const { order } = incomingOrderSignal;
    if (!order || !order.id) return;

    const existingIndex = orders.findIndex((o) => o.id === order.id);
    if (existingIndex !== -1) {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, ...order } : o)));
      return;
    }

    const matchesFilter =
      statusFilter === 'All' ||
      order.status === statusFilter ||
      (statusFilter === 'Unverified Payments' && order.paymentMethod === 'bKash Send Money (Manual)' && order.paymentStatus === 'Pending');
    const matchesSearch =
      !debouncedQuery.trim() ||
      [order.id, order.shippingAddress?.phone || '', order.shippingAddress?.fullName || '', order.shippingAddress?.district || order.shippingAddress?.city || ''].some((h) =>
        h.toLowerCase().includes(debouncedQuery.trim().toLowerCase())
      );

    if (pagination.page === 1 && sortKey === 'date' && sortDir === 'desc' && matchesFilter && matchesSearch) {
      setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev.slice(0, pageSize - 1)]));
      setPagination((prev) => ({ ...prev, totalItems: prev.totalItems + 1 }));
      setHighlightId(order.id);
      setTimeout(() => setHighlightId((h) => (h === order.id ? null : h)), 6000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingOrderSignal]);

  // "/" focuses search, Esc clears the selection.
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

  const resetSelection = () => {
    setSelected(new Set());
    setBulkStatus('');
  };
  const applyLocalQuery = (v: string) => { setLocalQuery(v); setPage(1); resetSelection(); };
  const applyStatusFilter = (s: string) => { setStatusFilter(s); setPage(1); resetSelection(); };
  const applyPageSize = (n: number) => { setPageSize(n); setPage(1); resetSelection(); };
  const goToPage = (p: number) => { setPage(p); resetSelection(); };
  const handleSort = (key: SortKey) => {
    if (key === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
    setPage(1);
    resetSelection();
  };

  const copyPhone = async (phone: string) => {
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(phone);
      setTimeout(() => setCopiedPhone(null), 1500);
    } catch { /* clipboard unavailable */ }
  };

  const handleStatusChange = async (orderId: string, status: OrderRecord['status']) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    await onUpdateOrderStatus(orderId, status);
  };

  const handlePaymentStatus = async (orderId: string, paymentStatus: string) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, paymentStatus } : o)));
    await onUpdatePaymentStatus(orderId, paymentStatus);
  };

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allSelected = orders.length > 0 && orders.every((o) => selected.has(o.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(orders.map((o) => o.id)));

  const applyBulk = async () => {
    if (!bulkStatus || selected.size === 0) return;
    const ids = [...selected];
    if (!window.confirm(`Move ${ids.length} order${ids.length > 1 ? 's' : ''} to “${bulkStatus}”?`)) return;
    setBulkBusy(true);
    try {
      const status = bulkStatus as OrderRecord['status'];
      setOrders((prev) => prev.map((o) => (selected.has(o.id) ? { ...o, status } : o)));
      if (onBulkUpdateStatus) await onBulkUpdateStatus(ids, status);
      else for (const id of ids) await onUpdateOrderStatus(id, status);
      resetSelection();
      fetchOrders();
    } finally {
      setBulkBusy(false);
    }
  };

  /** Delete orders after an explicit confirmation. Uses the database id so duplicate order numbers are safe. */
  const deleteOrders = async (list: OrderRecord[]) => {
    if (!onDeleteOrders || list.length === 0) return;
    const ids = list.map(rowKey);
    const label = list.length === 1 ? `order #${list[0].id}` : `${list.length} orders`;
    if (!window.confirm(`Permanently delete ${label}?\n\nThis cannot be undone. Stock is restored for orders that have not shipped yet.`)) return;
    setBulkBusy(true);
    try {
      const n = await onDeleteOrders(ids);
      if (n > 0) {
        const gone = new Set(ids);
        setOrders((prev) => prev.filter((o) => !gone.has(rowKey(o))));
        setDetailsOrderId(null);
        resetSelection();
        fetchOrders();
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const toCsv = (list: OrderRecord[]) => {
    const headers = ['Order ID', 'Customer Name', 'Phone', 'District', 'Address', 'Items', 'Total BDT', 'Payment Method', 'Payment Status', 'Status', 'Date'];
    const rows = list.map((o) => [
      o.id,
      o.shippingAddress.fullName,
      o.shippingAddress.phone,
      o.shippingAddress.district || o.shippingAddress.city || '',
      o.shippingAddress.fullAddress || o.shippingAddress.street || '',
      o.items.map((i) => `${i.product?.name || 'Item'} x${i.quantity}`).join('; '),
      o.total,
      o.paymentMethod || 'Cash on Delivery',
      o.paymentStatus || '',
      o.status,
      new Date(orderTimeMs(o)).toISOString().slice(0, 16).replace('T', ' ')
    ]);
    const csv = [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `Falak_Closet_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportToCSV = async () => {
    if (isExporting) return;
    if (selected.size > 0) {
      toCsv(orders.filter((o) => selected.has(o.id)));
      return;
    }
    setIsExporting(true);
    try {
      const res = await fetch(`/api/orders?${buildParams({ pageSize: 500 })}`, { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
      if ((data.orders as OrderRecord[]).length > 0) toCsv(data.orders as OrderRecord[]);
    } catch (err) {
      console.error('[OrdersTab] export failed', err);
    } finally {
      setIsExporting(false);
    }
  };

  const detailsOrder = detailsOrderId ? orders.find((o) => o.id === detailsOrderId) || null : null;
  const showSkeleton = isLoading && orders.length === 0;
  const showEmpty = !isLoading && orders.length === 0;
  const filtersActive = statusFilter !== 'All' || Boolean(effectiveQuery.trim());
  const verifyCount = counts?.['Unverified Payments'] ?? 0;

  /* ───── shared pieces ───── */

  const statusSelect = (order: OrderRecord, className = '') => (
    <select
      value={order.status}
      onChange={(e) => handleStatusChange(order.id, e.target.value as OrderRecord['status'])}
      aria-label={`Status of order ${order.id}`}
      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-stone-900/15 cursor-pointer ${statusBadgeStyle(order.status)} ${className}`}
    >
      {ORDER_STATUSES.map((st) => (
        <option key={st} value={st} className="bg-white text-stone-800">
          {st}
        </option>
      ))}
      {!(ORDER_STATUSES as readonly string[]).includes(order.status) && <option value={order.status}>{order.status}</option>}
    </select>
  );

  /** The one-click "do the next thing" button. */
  const primaryAction = (order: OrderRecord, size: 'sm' | 'lg' = 'sm') => {
    const verifyFirst = isManualBkash(order) && order.paymentStatus === 'Pending';
    const pad = size === 'lg' ? 'h-11 px-4 text-sm' : 'h-8 px-3 text-[11px]';
    if (verifyFirst) {
      return (
        <div className="flex items-center gap-1.5">
          <button onClick={() => handlePaymentStatus(order.id, 'Verified')} className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 font-bold text-white cursor-pointer ${pad}`}>
            <CheckCircle2 className="w-3.5 h-3.5" /> Verify payment
          </button>
          <button onClick={() => handlePaymentStatus(order.id, 'Rejected')} className={`rounded-lg border border-rose-200 bg-rose-50 font-bold text-rose-700 hover:bg-rose-100 cursor-pointer ${pad}`}>
            Reject
          </button>
        </div>
      );
    }
    const next = nextStatus(order.status);
    if (next) {
      return (
        <button onClick={() => handleStatusChange(order.id, next)} className={`inline-flex items-center gap-1.5 rounded-lg bg-stone-900 hover:bg-[#9B050B] font-bold text-white transition-colors cursor-pointer ${pad}`}>
          {nextActionLabel(next)} <ArrowRight className="w-3.5 h-3.5" />
        </button>
      );
    }
    if (order.status === 'Payment Pending' || order.status === 'On Hold') {
      return (
        <button onClick={() => setDetailsOrderId(order.id)} className={`rounded-lg border border-amber-300 bg-amber-50 font-bold text-amber-900 hover:bg-amber-100 cursor-pointer ${pad}`}>
          Review
        </button>
      );
    }
    return null;
  };

  const contactButtons = (order: OrderRecord) => {
    const phone = order.shippingAddress.phone;
    return (
      <div className="flex items-center gap-1">
        <a href={`tel:${phone}`} aria-label={`Call ${order.shippingAddress.fullName}`} title="Call" className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100">
          <Phone className="w-3.5 h-3.5" />
        </a>
        <a href={whatsappLink(phone)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp" className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
          <MessageCircle className="w-3.5 h-3.5" />
        </a>
        <button type="button" onClick={() => copyPhone(phone)} aria-label="Copy phone number" title="Copy number" className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-100 cursor-pointer">
          {copiedPhone === phone ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
    );
  };

  const paymentBadge = (order: OrderRecord) => {
    const bk = isManualBkash(order);
    const ps = order.paymentStatus || (bk ? 'Pending' : 'Verified');
    return (
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
          <Wallet className="w-3 h-3 text-stone-400" /> {bk ? 'bKash' : order.paymentMethod || 'Cash on Delivery'}
        </span>
        {bk && (
          <>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${ps === 'Verified' ? 'text-emerald-700' : ps === 'Rejected' ? 'text-rose-700' : 'text-amber-700'}`}>
              {ps === 'Pending' ? '● Awaiting verification' : ps}
            </p>
            {order.paymentTrxId && <p className="font-mono text-[10px] text-stone-500">TrxID {order.paymentTrxId}</p>}
          </>
        )}
      </div>
    );
  };

  const courierChip = (order: OrderRecord) =>
    order.consignmentId ? (
      <a
        href={`https://merchant.pathao.com/courier/orders/${order.consignmentId}`}
        target="_blank"
        rel="noopener noreferrer"
        title={`Pathao consignment ${order.consignmentId}`}
        className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-[#9B050B] hover:bg-rose-100"
      >
        <Truck className="w-3 h-3 shrink-0" />
        <span className="truncate">Pathao · {order.courierStatus || 'Pending'}</span>
      </a>
    ) : null;

  const ageInfo = (order: OrderRecord) => {
    const ms = Math.max(0, now - orderTimeMs(order));
    const overdue = needsAction(order.status) && ms > OVERDUE_MS;
    return { ms, overdue, label: ageLabel(ms) };
  };

  /* ───── rows ───── */

  const tableRow = (order: OrderRecord) => {
    const age = ageInfo(order);
    const isSel = selected.has(order.id);
    const bk = isManualBkash(order) && order.paymentStatus === 'Pending';
    return (
      <tr
        key={rowKey(order)}
        className={`align-top transition-colors ${highlightId === order.id ? 'bg-amber-50 motion-safe:animate-pulse' : isSel ? 'bg-amber-50/50' : 'hover:bg-stone-50'} ${age.overdue || bk ? 'shadow-[inset_3px_0_0_#e11d48]' : ''}`}
      >
        <td className="py-4 pl-4 pr-1 w-10">
          <input type="checkbox" checked={isSel} onChange={() => toggleOne(order.id)} aria-label={`Select order ${order.id}`} className="h-4 w-4 rounded border-stone-300 accent-stone-900 cursor-pointer" />
        </td>

        <td className="py-4 px-3 whitespace-nowrap">
          <button onClick={() => setDetailsOrderId(order.id)} className="font-mono text-sm font-bold text-[#9B050B] hover:underline cursor-pointer">
            #{order.id}
          </button>
          <p className={`mt-0.5 flex items-center gap-1 text-[11px] ${age.overdue ? 'font-bold text-rose-600' : 'text-stone-500'}`}>
            {age.overdue ? <Flame className="w-3 h-3" /> : <Clock className="w-3 h-3 text-stone-400" />}
            {age.label}
          </p>
          {order.promoCode && <span className="mt-1 inline-block rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-800">🎟 {order.promoCode}</span>}
        </td>

        <td className="py-4 px-3">
          <p className="text-sm font-bold text-stone-900">{order.shippingAddress.fullName}</p>
          <p className="mt-0.5 font-mono text-[11px] text-stone-500">{order.shippingAddress.phone}</p>
          <div className="mt-1.5">{contactButtons(order)}</div>
        </td>

        <td className="py-4 px-3">
          <ItemThumbs order={order} />
          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-stone-500">
            <MapPin className="w-3 h-3 text-rose-400" />
            <span className="max-w-[160px] truncate">{order.shippingAddress.district || order.shippingAddress.city || 'Dhaka'}</span>
          </p>
        </td>

        <td className="py-4 px-3 text-right whitespace-nowrap">
          <p className="font-mono text-sm font-black tabular-nums">{formatCurrency(order.total)}</p>
          <div className="mt-1.5 flex justify-end">{paymentBadge(order)}</div>
        </td>

        <td className="py-4 px-3 min-w-[190px]">
          <div className="space-y-2">
            {statusSelect(order)}
            <OrderStepper status={order.status} compact />
            {courierChip(order)}
          </div>
        </td>

        <td className="py-4 pl-3 pr-4 text-right whitespace-nowrap">
          <div className="flex flex-col items-end gap-1.5">
            {primaryAction(order)}
            <div className="flex items-center gap-1.5">
              <button onClick={() => setDetailsOrderId(order.id)} className="h-8 rounded-lg border border-stone-200 bg-white px-3 text-[11px] font-bold text-stone-700 hover:bg-stone-50 cursor-pointer">
                Details
              </button>
              <button onClick={() => onSelectOrderReceipt(order)} title="Print receipt" aria-label="Print receipt" className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </td>
      </tr>
    );
  };

  const mobileCard = (order: OrderRecord) => {
    const age = ageInfo(order);
    const isSel = selected.has(order.id);
    return (
      <div key={rowKey(order)} className={`rounded-2xl border bg-white p-4 space-y-3.5 ${highlightId === order.id ? 'border-amber-400 bg-amber-50' : isSel ? 'border-stone-900' : age.overdue ? 'border-rose-300' : 'border-stone-200'}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <input type="checkbox" checked={isSel} onChange={() => toggleOne(order.id)} aria-label={`Select order ${order.id}`} className="mt-1 h-5 w-5 rounded border-stone-300 accent-stone-900" />
            <div>
              <button onClick={() => setDetailsOrderId(order.id)} className="font-mono text-sm font-bold text-[#9B050B] text-left">
                #{order.id}
              </button>
              <p className={`flex items-center gap-1 text-[11px] ${age.overdue ? 'font-bold text-rose-600' : 'text-stone-500'}`}>
                {age.overdue ? <Flame className="w-3 h-3" /> : <Clock className="w-3 h-3" />} {age.label}
              </p>
            </div>
          </div>
          <p className="font-mono text-base font-black tabular-nums">{formatCurrency(order.total)}</p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{order.shippingAddress.fullName}</p>
            <p className="font-mono text-[11px] text-stone-500">{order.shippingAddress.phone}</p>
          </div>
          {contactButtons(order)}
        </div>

        <ItemThumbs order={order} />
        {paymentBadge(order)}
        <OrderStepper status={order.status} compact />
        {courierChip(order)}

        <div className="flex flex-wrap items-center gap-2">
          {statusSelect(order, 'flex-1 min-w-[140px] h-11')}
          <button onClick={() => onSelectOrderReceipt(order)} aria-label="Print receipt" className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600">
            <Printer className="w-4 h-4" />
          </button>
        </div>
        {primaryAction(order, 'lg')}
      </div>
    );
  };

  /* ───── render ───── */

  return (
    <div className="space-y-6 pb-24 text-stone-900">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-bold sm:text-3xl">Orders</h2>
          <p className="mt-1 text-xs text-stone-500">
            {stats ? `${stats.totalOrders} orders · ${stats.pendingFulfillment} waiting for you` : 'Track, confirm and ship customer orders'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pathaoOn && (
            <button
              onClick={() => void syncPathao(true)}
              disabled={syncing}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-bold hover:bg-stone-50 disabled:opacity-60 cursor-pointer"
              title={lastSynced ? `Last synced ${new Date(lastSynced).toLocaleTimeString()}` : 'Check Pathao for shipment updates'}
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing…' : 'Sync Pathao'}
            </button>
          )}
          <button onClick={exportToCSV} disabled={isExporting || pagination.totalItems === 0} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-bold hover:bg-stone-50 disabled:opacity-40 cursor-pointer" title={selected.size ? 'Export selected orders' : 'Export the current filtered view'}>
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {selected.size ? `Export ${selected.size}` : 'Export'}
          </button>
          {onOpenCreateOrderModal && (
            <button onClick={onOpenCreateOrderModal} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9B050B] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#800409] cursor-pointer">
              <PlusCircle className="w-4 h-4" /> New order
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile icon={ShoppingBag} label="Total orders" value={stats?.totalOrders ?? '—'} sub="all time" tone="bg-stone-100 text-stone-700" />
        <StatTile icon={Clock} label="Waiting for you" value={stats?.pendingFulfillment ?? '—'} sub="confirm, pack & ship" tone="bg-amber-50 text-amber-700" />
        <StatTile icon={CheckCircle2} label="Delivered" value={stats?.delivered ?? '—'} sub="completed shipments" tone="bg-emerald-50 text-emerald-700" />
        <StatTile icon={Wallet} label="Revenue" value={stats ? formatCurrency(stats.revenue) : '—'} sub="gross, all statuses" tone="bg-stone-900 text-[#F2C76E]" />
      </div>

      {syncNote && (
        <p className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-900">
          <Truck className="w-4 h-4 shrink-0" /> {syncNote}
          <button onClick={() => setSyncNote(null)} aria-label="Dismiss" className="ml-auto text-sky-700 hover:text-sky-900 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </p>
      )}

      {/* Verify-payment nudge */}
      {verifyCount > 0 && statusFilter !== 'Unverified Payments' && (
        <button onClick={() => applyStatusFilter('Unverified Payments')} className="flex w-full items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-left cursor-pointer hover:bg-rose-100/70">
          <ShieldAlert className="w-5 h-5 shrink-0 text-rose-600" />
          <span className="flex-1 text-sm font-bold text-rose-900">
            {verifyCount} bKash payment{verifyCount > 1 ? 's' : ''} waiting to be verified
            <span className="block text-xs font-medium text-rose-700">Customers have paid — verify so these orders can ship.</span>
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-800">Review <ArrowRight className="w-3.5 h-3.5" /></span>
        </button>
      )}

      {/* Toolbar */}
      <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              ref={searchRef}
              type="text"
              value={localQuery}
              onChange={(e) => applyLocalQuery(e.target.value)}
              placeholder="Search order ID, phone, name, district…   ( / )"
              className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-9 text-sm placeholder-stone-400 focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/15"
            />
            {localQuery && (
              <button type="button" onClick={() => applyLocalQuery('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <label className="flex items-center gap-2 text-[11px] text-stone-500">
            Rows
            <select value={pageSize} onChange={(e) => applyPageSize(Number(e.target.value))} className="h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-mono focus:outline-none cursor-pointer">
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 text-xs font-bold scrollbar-none" role="tablist" aria-label="Order status">
          {TABS.map((t) => {
            const count = counts?.[t.id] ?? 0;
            const on = statusFilter === t.id;
            const hot = !on && count > 0 && t.urgent;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => applyStatusFilter(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 transition-colors cursor-pointer ${
                  on ? 'bg-stone-900 text-white' : hot ? (t.urgent === 'rose' ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200 hover:bg-rose-100' : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100') : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {t.label}
                <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center font-mono text-[10px] leading-none ${on ? 'bg-white/20 text-white' : hot ? 'bg-white text-stone-900' : 'bg-white/70 text-stone-500'}`}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders */}
      {showSkeleton ? (
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 motion-safe:animate-pulse" aria-label="Loading orders">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-10 w-24 rounded bg-stone-200" />
              <div className="h-10 flex-1 rounded bg-stone-100" />
              <div className="h-8 w-28 rounded-lg bg-stone-100" />
            </div>
          ))}
        </div>
      ) : showEmpty ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-stone-300 bg-white py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100">
            <ShoppingBag className="h-6 w-6 text-stone-400" />
          </div>
          <div>
            <p className="text-sm font-bold">{filtersActive ? 'No orders match' : 'No orders yet'}</p>
            <p className="mt-1 text-xs text-stone-500">{effectiveQuery.trim() ? `Nothing found for “${effectiveQuery.trim()}”${statusFilter !== 'All' ? ' in this status' : ''}.` : filtersActive ? 'Nothing in this status right now.' : 'Orders appear here as customers check out.'}</p>
          </div>
          {filtersActive && (
            <button type="button" onClick={() => { applyLocalQuery(''); applyStatusFilter('All'); }} className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white cursor-pointer">
              <X className="h-3.5 w-3.5" /> Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${isLoading ? 'pointer-events-none opacity-60' : ''}`}>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] uppercase tracking-wider text-stone-500">
                    <th className="w-10 py-3 pl-4 pr-1">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all orders on this page" className="h-4 w-4 rounded border-stone-300 accent-stone-900 cursor-pointer" />
                    </th>
                    <SortableHeader label="Order" sortKey="date" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                    <th className="px-3 py-3 font-semibold">Customer</th>
                    <th className="px-3 py-3 font-semibold">Items &amp; location</th>
                    <SortableHeader label="Amount" sortKey="total" activeKey={sortKey} dir={sortDir} onSort={handleSort} align="right" />
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="py-3 pl-3 pr-4 text-right font-semibold">Next step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">{orders.map(tableRow)}</tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 lg:hidden">{orders.map(mobileCard)}</div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:flex-row">
            <span className="text-[11px] font-mono text-stone-500">
              {pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1}–{Math.min(pagination.page * pagination.pageSize, pagination.totalItems)} of {pagination.totalItems}
              {filtersActive && stats ? <span className="text-stone-400"> (filtered from {stats.totalOrders})</span> : null}
            </span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => goToPage(Math.max(1, page - 1))} disabled={pagination.page === 1} className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer">
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              {pagination.totalPages > 1 &&
                pageWindow(pagination.page, pagination.totalPages).map((n, idx) =>
                  n === '…' ? (
                    <span key={`e-${idx}`} className="px-1.5 text-xs text-stone-400">…</span>
                  ) : (
                    <button key={n} type="button" onClick={() => goToPage(n)} aria-current={n === pagination.page ? 'page' : undefined} className={`h-8 min-w-8 rounded-lg px-2 font-mono text-xs font-bold cursor-pointer ${n === pagination.page ? 'bg-stone-900 text-white' : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'}`}>
                      {n}
                    </button>
                  )
                )}
              <button type="button" onClick={() => goToPage(Math.min(pagination.totalPages, page + 1))} disabled={pagination.page === pagination.totalPages} className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer">
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div role="region" aria-label="Bulk actions" className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-white shadow-2xl">
          <span className="text-xs font-bold">
            <span className="font-mono text-[#F2C76E]">{selected.size}</span> selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} aria-label="Move selected orders to status" className="h-9 rounded-lg border-0 bg-white/10 px-2.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-white/40 cursor-pointer">
              <option value="" className="text-stone-900">Move to status…</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s} className="text-stone-900">
                  {s}
                </option>
              ))}
            </select>
            <button type="button" onClick={applyBulk} disabled={!bulkStatus || bulkBusy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9B050B] px-3.5 text-xs font-bold hover:bg-[#B8000A] disabled:opacity-40 cursor-pointer">
              {bulkBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Apply
            </button>
            <button type="button" onClick={exportToCSV} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold hover:bg-white/20 cursor-pointer">
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            {onDeleteOrders && (
              <button type="button" onClick={() => void deleteOrders(orders.filter((o) => selected.has(o.id)))} disabled={bulkBusy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-bold hover:bg-rose-500 disabled:opacity-50 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
            <button type="button" onClick={resetSelection} aria-label="Clear selection" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {detailsOrder && (
        <OrderDetailsModal
          order={detailsOrder}
          onClose={() => setDetailsOrderId(null)}
          onUpdateOrderStatus={handleStatusChange}
          onUpdatePaymentStatus={handlePaymentStatus}
          onCourierSynced={() => fetchOrders()}
          onDelete={onDeleteOrders ? () => deleteOrders([detailsOrder]) : undefined}
          onPrintReceipt={(o) => {
            setDetailsOrderId(null);
            onSelectOrderReceipt(o);
          }}
        />
      )}
    </div>
  );
}
