'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, LayoutDashboard, TrendingUp, Users, Package, Landmark } from 'lucide-react';
import type { OrderRecord } from '@/context/CartContext';
import type { Product } from '@/data/products';
import { computeDashboard, computeLive, orderTime, PERIODS, type NavTab, type Period } from '@/lib/dashboardMetrics';
import { SummaryView } from './dashboard/SummaryView';
import { SalesView } from './dashboard/SalesView';
import { CustomersView } from './dashboard/CustomersView';
import { ProductsView } from './dashboard/ProductsView';
import { ProfitView } from './dashboard/ProfitView';

interface OverviewTabProps {
  orders: OrderRecord[];
  products: Product[];
  onSelectOrderReceipt: (order: OrderRecord) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderRecord['status']) => void;
  onNavigateToTab: (tab: NavTab) => void;
}

type View = 'summary' | 'sales' | 'customers' | 'products' | 'profit';

const VIEWS: { id: View; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'summary', label: 'Summary', icon: LayoutDashboard },
  { id: 'sales', label: 'Sales', icon: TrendingUp },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'products', label: 'Products & Stock', icon: Package },
  { id: 'profit', label: 'Profit & Costs', icon: Landmark }
];

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function OverviewTab({ orders, products, onSelectOrderReceipt, onUpdateOrderStatus, onNavigateToTab }: OverviewTabProps) {
  const [now, setNow] = useState(() => Date.now());
  const [period, setPeriod] = useState<Period>('30d');
  const [view, setView] = useState<View>('summary');

  // Keep "today" honest if the tab stays open for hours.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const meta = PERIODS.find((p) => p.id === period)!;
  const d = useMemo(() => computeDashboard(orders, products, period, now), [orders, products, period, now]);
  const live = useMemo(() => computeLive(orders, now), [orders, now]);
  const recent = useMemo(() => [...orders].sort((a, b) => orderTime(b) - orderTime(a)).slice(0, 6), [orders]);

  const exportCsv = () => {
    const header = ['Order', 'Date', 'Customer', 'Phone', 'District', 'Items', 'Total (BDT)', 'Status', 'Payment'];
    const rows = [...d.curOrders]
      .sort((a, b) => orderTime(b) - orderTime(a))
      .map((o) => [
        o.id,
        new Date(orderTime(o)).toISOString().slice(0, 16).replace('T', ' '),
        o.shippingAddress.fullName,
        o.shippingAddress.phone,
        o.shippingAddress.district || o.shippingAddress.city || '',
        o.items.reduce((s, i) => s + i.quantity, 0),
        o.total,
        o.status,
        o.paymentMethod || 'Cash on Delivery'
      ]);
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-report-${period}-${new Date(now).toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const badge: Partial<Record<View, number>> = {
    summary: live.pending.count,
    products: d.inventory.out + d.inventory.low
  };

  return (
    <div className="space-y-6 text-stone-900">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold">Business Dashboard</h2>
          <p className="text-xs text-stone-500 mt-1">
            {new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            <span className="mx-1.5 text-stone-300">•</span>
            Comparing {meta.long}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-white rounded-xl border border-stone-200 shadow-xs" role="group" aria-label="Report period">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                aria-pressed={period === p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${period === p.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-stone-50 border border-stone-200 text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Section tabs */}
      <div className="-mx-1 px-1 overflow-x-auto">
        <div role="tablist" aria-label="Dashboard sections" className="inline-flex min-w-full sm:min-w-0 gap-1 border-b border-stone-200">
          {VIEWS.map((v) => {
            const Icon = v.icon;
            const active = view === v.id;
            const n = badge[v.id];
            return (
              <button
                key={v.id}
                role="tab"
                aria-selected={active}
                onClick={() => setView(v.id)}
                className={`relative -mb-px flex items-center gap-2 px-4 py-2.5 text-[13px] font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active ? 'border-[#9B050B] text-stone-900' : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#9B050B]' : ''}`} />
                {v.label}
                {n ? <span className="min-w-[18px] rounded-full bg-[#9B050B] px-1.5 py-0.5 text-center text-[10px] font-mono font-bold leading-none text-white">{n}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel">
        {view === 'summary' && (
          <SummaryView
            d={d}
            live={live}
            periodLabel={meta.label}
            recent={recent}
            onSelectOrderReceipt={onSelectOrderReceipt}
            onUpdateOrderStatus={onUpdateOrderStatus}
            onNavigate={onNavigateToTab}
          />
        )}
        {view === 'sales' && <SalesView d={d} periodLabel={meta.label} />}
        {view === 'customers' && <CustomersView d={d} onNavigate={onNavigateToTab} />}
        {view === 'products' && <ProductsView d={d} onNavigate={onNavigateToTab} />}
        {view === 'profit' && <ProfitView key={period} d={d} days={meta.days} now={now} onNavigate={onNavigateToTab} />}
      </div>
    </div>
  );
}
