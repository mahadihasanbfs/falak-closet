/**
 * dashboardMetrics.ts — pure business analytics for the admin dashboard.
 * No React, no I/O: feed it orders + products + a clock, get numbers back.
 */
import type { OrderRecord } from '@/context/CartContext';
import type { Product } from '@/data/products';

export type Period = 'today' | '7d' | '30d' | '90d';
export type NavTab = 'orders' | 'products' | 'promotions' | 'customers' | 'analytics' | 'finances';

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;
export const LOW_STOCK = 5;

export const PERIODS: { id: Period; label: string; long: string; days: number }[] = [
  { id: 'today', label: 'Today', long: 'today vs yesterday', days: 1 },
  { id: '7d', label: '7 days', long: 'last 7 days vs previous 7', days: 7 },
  { id: '30d', label: '30 days', long: 'last 30 days vs previous 30', days: 30 },
  { id: '90d', label: '90 days', long: 'last 90 days vs previous 90', days: 90 }
];

/** Never became (or no longer counts as) a real sale. */
export const NON_REVENUE = new Set<string>([
  'Cancelled',
  'Returned',
  'Refunded',
  'Refund Processing',
  'Payment Failed',
  'Failed Delivery'
]);
export const PROBLEM = new Set<string>([...NON_REVENUE, 'Return Requested']);
export const NEW_STAGE = new Set<string>(['Pending', 'Confirmed', 'Payment Pending']);
export const PREP_STAGE = new Set<string>(['Processing', 'Packed', 'Quality Checked', 'Ready for Shipment', 'On Hold']);
export const TRANSIT_STAGE = new Set<string>(['Shipped', 'Out for Delivery']);
export const DONE_STAGE = new Set<string>(['Delivered', 'Completed']);

/* ───────────── generic helpers ───────────── */

export function orderTime(o: OrderRecord): number {
  const t = new Date(o.date).getTime();
  if (!Number.isNaN(t)) return t;
  return typeof o.createdAt === 'number' ? o.createdAt : 0;
}

export function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function compact(n: number): string {
  const v = Math.abs(n);
  if (v >= 1e7) return `${+(n / 1e7).toFixed(1)}Cr`;
  if (v >= 1e5) return `${+(n / 1e5).toFixed(1)}L`;
  if (v >= 1e3) return `${+(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

export type DeltaTone = 'up' | 'down' | 'flat';
export interface DeltaInfo {
  label: string;
  tone: DeltaTone;
  pct: number | null;
}

export function delta(cur: number, prev: number): DeltaInfo {
  if (prev === 0 && cur === 0) return { label: '—', tone: 'flat', pct: null };
  if (prev === 0) return { label: 'New', tone: 'up', pct: null };
  const pct = ((cur - prev) / prev) * 100;
  if (Math.abs(pct) < 0.5) return { label: '0%', tone: 'flat', pct: 0 };
  return { label: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`, tone: pct > 0 ? 'up' : 'down', pct };
}

const phoneOf = (o: OrderRecord) => {
  const p = (o.shippingAddress?.phone || '').trim();
  return p === 'WALKIN' ? '' : p; // anonymous in-store sales are not customers
};
const sum = (l: OrderRecord[]) => l.reduce((s, o) => s + o.total, 0);

/** Buying price for an order line: variation → snapshot → current catalog. 0 = unknown. */
function unitCost(
  it: OrderRecord['items'][number],
  catalog: Map<string, Product>
): number {
  const p = it.product;
  if (!p) return 0;
  const color = (it.selectedColor || '').toLowerCase();
  const size = (it.selectedSize || '').toLowerCase();
  const fromVars = (vars?: Product['variations']) =>
    vars?.find((v) => (v.colorName || '').toLowerCase() === color && (v.size || '').toLowerCase() === size)?.buyingPrice;
  const live = catalog.get(p.id);
  const cost =
    fromVars(p.variations) ?? (p.buyingPrice && p.buyingPrice > 0 ? p.buyingPrice : undefined) ?? fromVars(live?.variations) ?? live?.buyingPrice;
  return typeof cost === 'number' && cost > 0 ? cost : 0;
}

/* ───────────── result types ───────────── */

export type InsightTone = 'good' | 'warn' | 'bad' | 'info';
export interface Insight {
  tone: InsightTone;
  title: string;
  detail: string;
  tab?: NavTab;
  cta?: string;
}

export interface Bucket {
  label: string;
  revenue: number;
  orders: number;
}

export interface NamedStat {
  name: string;
  orders: number;
  revenue: number;
}

export interface ProductStat {
  product: Product;
  units: number;
  revenue: number;
  profit: number;
  costKnown: boolean;
}

export interface StockForecast {
  product: Product;
  stock: number;
  perDay: number;
  daysLeft: number;
}

export interface CustomerRow {
  name: string;
  phone: string;
  orders: number;
  total: number;
  lastOrderDays: number;
}

export interface HealthPart {
  label: string;
  score: number; // 0..100
  hint: string;
}

export interface Dashboard {
  days: number;
  revenue: number;
  orderCount: number;
  allOrderCount: number;
  aov: number;
  units: number;
  discountGiven: number;
  customers: number;
  newCustomers: number;
  returningCustomers: number;
  deliveredRate: number;
  problemRate: number;
  estProfit: number;
  estMargin: number;
  costCoverage: number; // share of revenue whose cost is known (0..1)
  deltas: Record<'revenue' | 'orders' | 'aov' | 'customers' | 'delivered' | 'problems' | 'profit', DeltaInfo>;
  buckets: Bucket[];
  pipeline: { key: string; count: number; color: string }[];
  payments: NamedStat[];
  locations: NamedStat[];
  categories: { name: string; revenue: number; profit: number }[];
  coupons: { code: string; orders: number; discount: number }[];
  couponShare: number;
  weekdays: { label: string; orders: number; revenue: number }[];
  heatmap: number[][]; // [day 0=Mon..6=Sun][hour]
  heatmapMax: number;
  peak: { day: string; hour: string } | null;
  topProducts: ProductStat[];
  marginBest: ProductStat[];
  marginWorst: ProductStat[];
  topCustomers: CustomerRow[];
  segments: { key: string; count: number; color: string; hint: string }[];
  atRisk: CustomerRow[];
  totalCustomersEver: number;
  repeatRate: number;
  top3Share: number;
  inventory: {
    healthy: number;
    low: number;
    out: number;
    needs: Product[];
    costValue: number;
    retailValue: number;
    forecast: StockForecast[];
    deadStock: Product[];
    deadStockValue: number;
    lostSalesRisk: Product[];
  };
  unverified: number;
  waiting: number;
  insights: Insight[];
  health: { score: number | null; parts: HealthPart[] };
  curOrders: OrderRecord[];
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dayIndex = (t: number) => (new Date(t).getDay() + 6) % 7; // Mon=0

function hourLabel(h: number): string {
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr} ${suffix}`;
}

function clamp(n: number, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, n));
}

/* ───────────── main ───────────── */

export function computeDashboard(
  orders: OrderRecord[],
  products: Product[],
  period: Period,
  now: number
): Dashboard {
  const meta = PERIODS.find((p) => p.id === period)!;
  const days = meta.days;
  const todayStart = startOfDay(now);
  const start = todayStart - (days - 1) * DAY;
  const end = todayStart + DAY;
  const prevStart = start - days * DAY;

  const catalog = new Map(products.map((p) => [p.id, p]));
  const inRange = (o: OrderRecord, from: number, to: number) => {
    const t = orderTime(o);
    return t >= from && t < to;
  };

  const curAll = orders.filter((o) => inRange(o, start, end));
  const prevAll = orders.filter((o) => inRange(o, prevStart, start));
  const cur = curAll.filter((o) => !NON_REVENUE.has(o.status));
  const prev = prevAll.filter((o) => !NON_REVENUE.has(o.status));
  const valid = orders.filter((o) => !NON_REVENUE.has(o.status));

  /* profit estimate over valid orders */
  const profitOf = (list: OrderRecord[]) => {
    let profit = 0;
    let revenueKnown = 0;
    let revenueAll = 0;
    for (const o of list) {
      let lineRevenueAll = 0;
      let lineRevenueKnown = 0;
      let cost = 0;
      for (const it of o.items) {
        const rev = it.quantity * (it.product?.price ?? 0);
        const uc = unitCost(it, catalog);
        lineRevenueAll += rev;
        if (uc > 0) {
          lineRevenueKnown += rev;
          cost += uc * it.quantity;
        }
      }
      // Order-level: sale price after discount, minus known item costs.
      const itemsRevenue = Math.max(o.subtotal - (o.discount || 0), 0);
      const scale = lineRevenueAll > 0 ? lineRevenueKnown / lineRevenueAll : 0;
      profit += itemsRevenue * scale - cost;
      revenueKnown += itemsRevenue * scale;
      revenueAll += itemsRevenue;
    }
    return { profit, coverage: revenueAll > 0 ? revenueKnown / revenueAll : 0, revenueAll };
  };
  const curProfit = profitOf(cur);
  const prevProfit = profitOf(prev);

  /* customers */
  const firstSeen = new Map<string, number>();
  const lifetime = new Map<string, { name: string; phone: string; orders: number; total: number; last: number }>();
  for (const o of valid) {
    const p = phoneOf(o);
    if (!p) continue;
    const t = orderTime(o);
    if (!firstSeen.has(p) || t < (firstSeen.get(p) as number)) firstSeen.set(p, t);
    const row = lifetime.get(p) ?? { name: o.shippingAddress.fullName, phone: p, orders: 0, total: 0, last: 0 };
    row.orders += 1;
    row.total += o.total;
    if (t >= row.last) {
      row.last = t;
      row.name = o.shippingAddress.fullName || row.name;
    }
    lifetime.set(p, row);
  }
  const custCur = new Set(cur.map(phoneOf).filter(Boolean));
  const custPrev = new Set(prev.map(phoneOf).filter(Boolean));
  let newCustomers = 0;
  custCur.forEach((p) => {
    if ((firstSeen.get(p) ?? 0) >= start) newCustomers += 1;
  });

  const lifetimeRows = [...lifetime.values()];
  const daysSince = (t: number) => Math.floor((now - t) / DAY);
  const toRow = (r: (typeof lifetimeRows)[number]): CustomerRow => ({
    name: r.name,
    phone: r.phone,
    orders: r.orders,
    total: r.total,
    lastOrderDays: daysSince(r.last)
  });
  const repeaters = lifetimeRows.filter((r) => r.orders >= 2).length;
  const segCounts = { vip: 0, loyal: 0, fresh: 0, once: 0, atRisk: 0, lost: 0 };
  for (const r of lifetimeRows) {
    const since = daysSince(r.last);
    if (since > 120) segCounts.lost += 1;
    else if (since > 45 && r.orders >= 2) segCounts.atRisk += 1;
    else if (r.orders >= 4) segCounts.vip += 1;
    else if (r.orders >= 2) segCounts.loyal += 1;
    else if (since <= 30) segCounts.fresh += 1;
    else segCounts.once += 1;
  }
  const segments = [
    { key: 'VIP', count: segCounts.vip, color: 'bg-amber-500', hint: '4+ orders, active' },
    { key: 'Loyal', count: segCounts.loyal, color: 'bg-emerald-500', hint: '2–3 orders, active' },
    { key: 'New', count: segCounts.fresh, color: 'bg-blue-500', hint: 'First order in last 30 days' },
    { key: 'One-time', count: segCounts.once, color: 'bg-stone-400', hint: 'Single order, 30+ days ago' },
    { key: 'At risk', count: segCounts.atRisk, color: 'bg-orange-500', hint: 'Repeat buyers silent 45+ days' },
    { key: 'Lost', count: segCounts.lost, color: 'bg-rose-500', hint: 'No order in 120+ days' }
  ];
  const atRisk = lifetimeRows
    .filter((r) => daysSince(r.last) > 45 && daysSince(r.last) <= 120 && r.orders >= 2)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)
    .map(toRow);

  const spend = new Map<string, { name: string; phone: string; orders: number; total: number; last: number }>();
  for (const o of cur) {
    const p = phoneOf(o);
    if (!p) continue;
    const row = spend.get(p) ?? { name: o.shippingAddress.fullName, phone: p, orders: 0, total: 0, last: 0 };
    row.orders += 1;
    row.total += o.total;
    row.last = Math.max(row.last, orderTime(o));
    spend.set(p, row);
  }
  const spendRows = [...spend.values()].sort((a, b) => b.total - a.total);
  const topCustomers = spendRows.slice(0, 5).map(toRow);
  const curRevenue = sum(cur);
  const top3Share = curRevenue > 0 ? (spendRows.slice(0, 3).reduce((s, r) => s + r.total, 0) / curRevenue) * 100 : 0;

  /* rates */
  const delivered = curAll.filter((o) => DONE_STAGE.has(o.status)).length;
  const problems = curAll.filter((o) => PROBLEM.has(o.status)).length;
  const prevDelivered = prevAll.filter((o) => DONE_STAGE.has(o.status)).length;
  const prevProblems = prevAll.filter((o) => PROBLEM.has(o.status)).length;
  const rate = (n: number, total: number) => (total ? (n / total) * 100 : 0);
  const deliveredRate = rate(delivered, curAll.length);
  const problemRate = rate(problems, curAll.length);

  /* buckets */
  const bucketCount = period === 'today' ? 24 : period === '90d' ? 18 : days;
  const bucketMs = period === 'today' ? HOUR : period === '90d' ? 5 * DAY : DAY;
  const buckets: Bucket[] = Array.from({ length: bucketCount }, (_, i) => {
    const d = new Date(start + i * bucketMs);
    return {
      label:
        period === 'today'
          ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
          : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      revenue: 0,
      orders: 0
    };
  });
  for (const o of cur) {
    const idx = Math.min(bucketCount - 1, Math.floor((orderTime(o) - start) / bucketMs));
    if (idx >= 0) {
      buckets[idx].revenue += o.total;
      buckets[idx].orders += 1;
    }
  }

  const pipeline = [
    { key: 'New', count: curAll.filter((o) => NEW_STAGE.has(o.status)).length, color: 'bg-amber-400' },
    { key: 'Preparing', count: curAll.filter((o) => PREP_STAGE.has(o.status)).length, color: 'bg-orange-500' },
    { key: 'In transit', count: curAll.filter((o) => TRANSIT_STAGE.has(o.status)).length, color: 'bg-blue-500' },
    { key: 'Delivered', count: delivered, color: 'bg-emerald-500' },
    { key: 'Cancelled / returned', count: problems, color: 'bg-rose-500' }
  ];

  /* breakdowns */
  const tally = (list: OrderRecord[], keyOf: (o: OrderRecord) => string): NamedStat[] => {
    const m = new Map<string, { orders: number; revenue: number }>();
    for (const o of list) {
      const k = keyOf(o);
      const row = m.get(k) ?? { orders: 0, revenue: 0 };
      row.orders += 1;
      row.revenue += o.total;
      m.set(k, row);
    }
    return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue);
  };
  const payments = tally(cur, (o) => o.paymentMethod || 'Cash on Delivery').slice(0, 5);
  const locations = tally(
    cur,
    (o) => (o.shippingAddress?.district || o.shippingAddress?.city || 'Unknown').trim() || 'Unknown'
  ).slice(0, 6);

  const couponMap = new Map<string, { orders: number; discount: number }>();
  for (const o of cur) {
    if (!o.promoCode) continue;
    const row = couponMap.get(o.promoCode) ?? { orders: 0, discount: 0 };
    row.orders += 1;
    row.discount += o.discount || 0;
    couponMap.set(o.promoCode, row);
  }
  const coupons = [...couponMap.entries()]
    .map(([code, v]) => ({ code, ...v }))
    .sort((a, b) => b.discount - a.discount)
    .slice(0, 5);
  const couponOrders = cur.filter((o) => !!o.promoCode).length;
  const couponShare = cur.length ? (couponOrders / cur.length) * 100 : 0;
  const discountGiven = cur.reduce((s, o) => s + (o.discount || 0), 0);

  /* products */
  const catMap = new Map<string, { revenue: number; profit: number }>();
  const prodMap = new Map<string, ProductStat>();
  let units = 0;
  for (const o of cur) {
    for (const it of o.items) {
      const price = it.product?.price ?? 0;
      const rev = it.quantity * price;
      const uc = unitCost(it, catalog);
      const profit = uc > 0 ? it.quantity * (price - uc) : 0;
      units += it.quantity;
      const cat = it.product?.category || 'Other';
      const c = catMap.get(cat) ?? { revenue: 0, profit: 0 };
      c.revenue += rev;
      c.profit += profit;
      catMap.set(cat, c);
      const id = it.product?.id;
      if (!id) continue;
      const row = prodMap.get(id) ?? { product: catalog.get(id) ?? it.product, units: 0, revenue: 0, profit: 0, costKnown: uc > 0 };
      row.units += it.quantity;
      row.revenue += rev;
      row.profit += profit;
      row.costKnown = row.costKnown || uc > 0;
      prodMap.set(id, row);
    }
  }
  const categories = [...catMap.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);
  const prodRows = [...prodMap.values()];
  const topProducts = [...prodRows].sort((a, b) => b.units - a.units).slice(0, 6);
  const withCost = prodRows.filter((r) => r.costKnown && r.revenue > 0);
  const marginOf = (r: ProductStat) => r.profit / r.revenue;
  const marginBest = [...withCost].sort((a, b) => marginOf(b) - marginOf(a)).slice(0, 5);
  const marginWorst = [...withCost].sort((a, b) => marginOf(a) - marginOf(b)).slice(0, 5);

  /* weekday + heatmap (last 90 days of real sales, so the pattern is meaningful) */
  const heatmap: number[][] = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const weekdays = DAY_LABELS.map((label) => ({ label, orders: 0, revenue: 0 }));
  for (const o of valid) {
    const t = orderTime(o);
    if (t < now - 90 * DAY || t > now + DAY) continue;
    const d = dayIndex(t);
    const h = new Date(t).getHours();
    heatmap[d][h] += 1;
    weekdays[d].orders += 1;
    weekdays[d].revenue += o.total;
  }
  let heatmapMax = 0;
  let peak: Dashboard['peak'] = null;
  let peakCount = 0;
  heatmap.forEach((row, d) =>
    row.forEach((n, h) => {
      heatmapMax = Math.max(heatmapMax, n);
      if (n > peakCount) {
        peakCount = n;
        peak = { day: DAY_LABELS[d], hour: hourLabel(h) };
      }
    })
  );

  /* inventory + forecast */
  const stockOf = (p: Product) => p.stock ?? 10; // untracked counts as in stock
  const sold30 = new Map<string, number>();
  const sold90 = new Map<string, number>();
  for (const o of valid) {
    const t = orderTime(o);
    for (const it of o.items) {
      const id = it.product?.id;
      if (!id) continue;
      if (t >= now - 30 * DAY) sold30.set(id, (sold30.get(id) ?? 0) + it.quantity);
      if (t >= now - 90 * DAY) sold90.set(id, (sold90.get(id) ?? 0) + it.quantity);
    }
  }
  const out = products.filter((p) => stockOf(p) <= 0);
  const low = products.filter((p) => stockOf(p) > 0 && stockOf(p) < LOW_STOCK);
  const forecast: StockForecast[] = products
    .filter((p) => stockOf(p) > 0 && (sold30.get(p.id) ?? 0) > 0)
    .map((p) => {
      const perDay = (sold30.get(p.id) ?? 0) / 30;
      return { product: p, stock: stockOf(p), perDay, daysLeft: stockOf(p) / perDay };
    })
    .filter((f) => f.daysLeft <= 21)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 6);
  const deadStock = products.filter((p) => stockOf(p) > 0 && !sold90.get(p.id));
  const costOf = (p: Product) => (p.buyingPrice && p.buyingPrice > 0 ? p.buyingPrice : 0);
  const lostSalesRisk = out.filter((p) => (sold30.get(p.id) ?? 0) > 0);

  const unverified = orders.filter(
    (o) => o.paymentMethod === 'bKash Send Money (Manual)' && o.paymentStatus === 'Pending' && !NON_REVENUE.has(o.status)
  ).length;
  const waiting = orders.filter((o) => NEW_STAGE.has(o.status) || PREP_STAGE.has(o.status)).length;

  const deltas = {
    revenue: delta(curRevenue, sum(prev)),
    orders: delta(cur.length, prev.length),
    aov: delta(cur.length ? curRevenue / cur.length : 0, prev.length ? sum(prev) / prev.length : 0),
    customers: delta(custCur.size, custPrev.size),
    delivered: delta(rate(delivered, curAll.length), rate(prevDelivered, prevAll.length)),
    problems: delta(problemRate, rate(prevProblems, prevAll.length)),
    profit: delta(curProfit.profit, prevProfit.profit)
  };

  const inventory = {
    healthy: products.length - out.length - low.length,
    low: low.length,
    out: out.length,
    needs: [...out, ...low].sort((a, b) => stockOf(a) - stockOf(b)),
    costValue: products.reduce((s, p) => s + costOf(p) * Math.max(stockOf(p), 0), 0),
    retailValue: products.reduce((s, p) => s + (p.price || 0) * Math.max(stockOf(p), 0), 0),
    forecast,
    deadStock,
    deadStockValue: deadStock.reduce((s, p) => s + (costOf(p) || p.price || 0) * stockOf(p), 0),
    lostSalesRisk
  };

  const repeatRate = lifetimeRows.length ? (repeaters / lifetimeRows.length) * 100 : 0;

  /* health score — only parts we have enough data for */
  const enough = curAll.length >= 5;
  const parts: HealthPart[] = [];
  if (enough && deltas.revenue.pct !== null) {
    parts.push({
      label: 'Sales growth',
      score: clamp(50 + (deltas.revenue.pct as number) * 2),
      hint: `${deltas.revenue.label} vs previous period`
    });
  }
  if (enough) {
    parts.push({ label: 'Delivery success', score: clamp((deliveredRate / 80) * 100), hint: `${deliveredRate.toFixed(0)}% delivered (goal 80%)` });
    parts.push({ label: 'Low cancellations', score: clamp(100 - (problemRate / 20) * 100), hint: `${problemRate.toFixed(0)}% cancelled/returned (goal under 10%)` });
  }
  if (products.length > 0) {
    parts.push({
      label: 'Stock health',
      score: clamp((inventory.healthy / products.length) * 100),
      hint: `${inventory.healthy} of ${products.length} products well stocked`
    });
  }
  if (lifetimeRows.length >= 5) {
    parts.push({ label: 'Repeat customers', score: clamp((repeatRate / 30) * 100), hint: `${repeatRate.toFixed(0)}% buy again (goal 30%)` });
  }
  const score = parts.length >= 2 ? Math.round(parts.reduce((s, p) => s + p.score, 0) / parts.length) : null;

  /* insights */
  const insights: Insight[] = [];
  const money = (n: number) => `৳${Math.round(n).toLocaleString('en-IN')}`;

  if (lostSalesRisk.length > 0) {
    insights.push({
      tone: 'bad',
      title: `${lostSalesRisk.length} selling product${lostSalesRisk.length > 1 ? 's are' : ' is'} out of stock`,
      detail: `${lostSalesRisk.slice(0, 2).map((p) => p.name).join(', ')}${lostSalesRisk.length > 2 ? ' and more' : ''} sold in the last 30 days — you are losing sales until restocked.`,
      tab: 'products',
      cta: 'Restock now'
    });
  }
  if (unverified > 0) {
    insights.push({
      tone: 'bad',
      title: `${unverified} bKash payment${unverified > 1 ? 's' : ''} not verified`,
      detail: 'Customers have paid but the payment is still pending. Verify so these orders can ship.',
      tab: 'orders',
      cta: 'Verify payments'
    });
  }
  if (enough && problemRate >= 15) {
    insights.push({
      tone: 'bad',
      title: `High cancellation / return rate (${problemRate.toFixed(0)}%)`,
      detail: 'More than 1 in 7 orders fail. Check delivery partners, product descriptions and COD confirmation calls.',
      tab: 'orders',
      cta: 'Review orders'
    });
  } else if (enough && problemRate >= 8) {
    insights.push({
      tone: 'warn',
      title: `Cancellation rate is ${problemRate.toFixed(0)}%`,
      detail: 'A healthy shop stays under about 8%. Confirming COD orders by phone usually helps.',
      tab: 'orders'
    });
  }
  const runningOut = forecast.filter((f) => f.daysLeft <= 7);
  if (runningOut.length > 0) {
    insights.push({
      tone: 'warn',
      title: `${runningOut.length} product${runningOut.length > 1 ? 's' : ''} will sell out within a week`,
      detail: `${runningOut[0].product.name} has about ${Math.max(1, Math.round(runningOut[0].daysLeft))} day(s) of stock at the current sales pace.`,
      tab: 'products',
      cta: 'Plan restock'
    });
  }
  if (enough && deltas.revenue.pct !== null) {
    if ((deltas.revenue.pct as number) >= 10) {
      insights.push({
        tone: 'good',
        title: `Revenue is up ${deltas.revenue.label}`,
        detail: `${money(curRevenue)} this period compared with ${money(sum(prev))} before. Keep doing what is working.`
      });
    } else if ((deltas.revenue.pct as number) <= -10) {
      insights.push({
        tone: 'warn',
        title: `Revenue is down ${deltas.revenue.label.replace('-', '')}`,
        detail: `${money(curRevenue)} vs ${money(sum(prev))} in the previous period. Consider a campaign or discount code.`,
        tab: 'promotions',
        cta: 'Create a promo'
      });
    }
  }
  if (segCounts.atRisk + segCounts.lost > 0 && segCounts.atRisk > 0) {
    insights.push({
      tone: 'info',
      title: `${segCounts.atRisk} repeat customer${segCounts.atRisk > 1 ? 's have' : ' has'} gone quiet`,
      detail: 'They bought more than once but not in 45+ days. A personal message or small offer can win them back.',
      tab: 'customers',
      cta: 'See customers'
    });
  }
  if (lifetimeRows.length >= 10 && repeatRate < 20) {
    insights.push({
      tone: 'warn',
      title: `Only ${repeatRate.toFixed(0)}% of customers buy again`,
      detail: 'Repeat buyers cost less to win. Try a thank-you coupon on the second order.',
      tab: 'promotions'
    });
  }
  if (top3Share >= 40 && cur.length >= 8) {
    insights.push({
      tone: 'info',
      title: `Top 3 customers bring ${top3Share.toFixed(0)}% of revenue`,
      detail: 'Sales depend on a few buyers. Widen your customer base to reduce risk.'
    });
  }
  if (couponShare >= 50 && cur.length >= 8) {
    insights.push({
      tone: 'warn',
      title: `${couponShare.toFixed(0)}% of orders use a discount code`,
      detail: `You gave away ${money(discountGiven)} in discounts. Check that margins still hold.`,
      tab: 'promotions'
    });
  }
  const cod = payments.find((p) => /cash on delivery|cod/i.test(p.name));
  if (cod && cur.length >= 8 && (cod.orders / cur.length) * 100 >= 85) {
    insights.push({
      tone: 'info',
      title: `${Math.round((cod.orders / cur.length) * 100)}% of orders are Cash on Delivery`,
      detail: 'COD has the highest return risk. Offer a small prepaid discount to shift customers to bKash.'
    });
  }
  if (curProfit.coverage >= 0.5 && curProfit.revenueAll > 0) {
    const m = (curProfit.profit / curProfit.revenueAll) * 100;
    if (m < 20) {
      insights.push({
        tone: 'warn',
        title: `Profit margin is thin (${m.toFixed(0)}%)`,
        detail: 'After buying cost, little is left. Review pricing on your lowest-margin products.',
        tab: 'products'
      });
    } else if (m >= 35) {
      insights.push({ tone: 'good', title: `Healthy profit margin (${m.toFixed(0)}%)`, detail: 'Your pricing leaves a comfortable margin after product cost.' });
    }
  }
  if (inventory.deadStock.length > 0 && inventory.deadStockValue > 0) {
    insights.push({
      tone: 'info',
      title: `${inventory.deadStock.length} products have not sold in 90 days`,
      detail: `About ${money(inventory.deadStockValue)} of stock is sitting idle. Consider a clearance offer.`,
      tab: 'products'
    });
  }
  if (peak) {
    const pk = peak as { day: string; hour: string };
    insights.push({
      tone: 'info',
      title: `Customers order most on ${pk.day} around ${pk.hour}`,
      detail: 'Schedule social posts, banners and promotions just before this window for the best reach.'
    });
  }
  if (curProfit.coverage < 0.5 && cur.length > 0) {
    insights.push({
      tone: 'info',
      title: 'Add buying prices to see real profit',
      detail: 'Most products have no buying price, so profit figures are incomplete. Add it in the product form.',
      tab: 'products'
    });
  }
  const order: Record<InsightTone, number> = { bad: 0, warn: 1, good: 2, info: 3 };
  insights.sort((a, b) => order[a.tone] - order[b.tone]);

  return {
    days,
    revenue: curRevenue,
    orderCount: cur.length,
    allOrderCount: curAll.length,
    aov: cur.length ? curRevenue / cur.length : 0,
    units,
    discountGiven,
    customers: custCur.size,
    newCustomers,
    returningCustomers: Math.max(custCur.size - newCustomers, 0),
    deliveredRate,
    problemRate,
    estProfit: curProfit.profit,
    estMargin: curProfit.revenueAll > 0 ? (curProfit.profit / curProfit.revenueAll) * 100 : 0,
    costCoverage: curProfit.coverage,
    deltas,
    buckets,
    pipeline,
    payments,
    locations,
    categories,
    coupons,
    couponShare,
    weekdays,
    heatmap,
    heatmapMax,
    peak,
    topProducts,
    marginBest,
    marginWorst,
    topCustomers,
    segments,
    atRisk,
    totalCustomersEver: lifetimeRows.length,
    repeatRate,
    top3Share,
    inventory,
    unverified,
    waiting,
    insights,
    health: { score, parts },
    curOrders: cur
  };
}

/* ───────────── live "command center" numbers (period-independent) ───────────── */

export interface PendingOrder {
  order: OrderRecord;
  ageMs: number;
  /** Next status in the normal fulfilment flow, or null when a human must look (payment, hold). */
  next: OrderRecord['status'] | null;
}

export interface LiveStats {
  pending: {
    count: number;
    value: number;
    overdue: number; // waiting more than 24h
    oldestMs: number;
    unverified: number;
    byStatus: { status: string; count: number }[];
    oldest: PendingOrder[];
  };
  today: { orders: number; revenue: number; yesterday: number; avgPerDay: number; delta: DeltaInfo };
  month: {
    label: string;
    revenue: number;
    orders: number;
    lastMonthTotal: number;
    lastMonthSamePoint: number;
    projected: number | null;
    projectedDelta: DeltaInfo | null;
    progressPct: number; // MTD as % of last month total
    daysElapsed: number;
    daysInMonth: number;
    delta: DeltaInfo;
  };
}

const NEXT_STATUS: Record<string, OrderRecord['status'] | null> = {
  Pending: 'Confirmed',
  Confirmed: 'Processing',
  Processing: 'Packed',
  'Quality Checked': 'Packed',
  Packed: 'Ready for Shipment',
  'Ready for Shipment': 'Shipped',
  'Payment Pending': null,
  'On Hold': null
};

export function computeLive(orders: OrderRecord[], now: number): LiveStats {
  const pendingOrders = orders.filter((o) => NEW_STAGE.has(o.status) || PREP_STAGE.has(o.status));
  const counts = new Map<string, number>();
  for (const o of pendingOrders) counts.set(o.status, (counts.get(o.status) ?? 0) + 1);
  const byStatus = [...counts.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count);
  const withAge: PendingOrder[] = pendingOrders
    .map((order) => ({ order, ageMs: Math.max(0, now - orderTime(order)), next: NEXT_STATUS[order.status] ?? null }))
    .sort((a, b) => b.ageMs - a.ageMs);

  const valid = orders.filter((o) => !NON_REVENUE.has(o.status));
  const todayStart = startOfDay(now);
  const revenueBetween = (from: number, to: number) =>
    valid.reduce((s, o) => {
      const t = orderTime(o);
      return t >= from && t < to ? s + o.total : s;
    }, 0);
  const countBetween = (from: number, to: number) => valid.filter((o) => orderTime(o) >= from && orderTime(o) < to).length;

  const todayRevenue = revenueBetween(todayStart, todayStart + DAY);
  const yesterday = revenueBetween(todayStart - DAY, todayStart);
  const last30 = revenueBetween(todayStart - 30 * DAY, todayStart);
  const avgPerDay = last30 / 30;

  const nowD = new Date(now);
  const monthStart = new Date(nowD.getFullYear(), nowD.getMonth(), 1).getTime();
  const lastMonthStart = new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1).getTime();
  const daysInMonth = new Date(nowD.getFullYear(), nowD.getMonth() + 1, 0).getDate();
  const elapsedMs = now - monthStart;
  const daysElapsed = Math.max(elapsedMs / DAY, 0.01);
  const mtd = revenueBetween(monthStart, now + 1);
  const lastMonthTotal = revenueBetween(lastMonthStart, monthStart);
  const lastMonthSamePoint = revenueBetween(lastMonthStart, Math.min(lastMonthStart + elapsedMs, monthStart));
  const projected = daysElapsed >= 3 ? (mtd / daysElapsed) * daysInMonth : null;

  return {
    pending: {
      count: pendingOrders.length,
      value: sum(pendingOrders),
      overdue: withAge.filter((p) => p.ageMs > DAY).length,
      oldestMs: withAge[0]?.ageMs ?? 0,
      unverified: pendingOrders.filter((o) => o.paymentMethod === 'bKash Send Money (Manual)' && o.paymentStatus === 'Pending').length,
      byStatus,
      oldest: withAge.slice(0, 5)
    },
    today: {
      orders: countBetween(todayStart, todayStart + DAY),
      revenue: todayRevenue,
      yesterday,
      avgPerDay,
      delta: delta(todayRevenue, yesterday)
    },
    month: {
      label: nowD.toLocaleDateString('en-GB', { month: 'long' }),
      revenue: mtd,
      orders: countBetween(monthStart, now + 1),
      lastMonthTotal,
      lastMonthSamePoint,
      projected,
      projectedDelta: projected === null ? null : delta(projected, lastMonthTotal),
      progressPct: lastMonthTotal > 0 ? (mtd / lastMonthTotal) * 100 : 0,
      daysElapsed: Math.floor(daysElapsed),
      daysInMonth,
      delta: delta(mtd, lastMonthSamePoint)
    }
  };
}
