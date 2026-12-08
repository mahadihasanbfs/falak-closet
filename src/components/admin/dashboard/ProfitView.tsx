'use client';

import React, { useEffect, useState } from 'react';
import { Landmark, TriangleAlert } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { DAY, startOfDay, type Dashboard, type NavTab } from '@/lib/dashboardMetrics';
import { BarRow, Empty, Note, Panel, Stat } from './ui';

interface FinanceSummary {
  netDeliveredRevenue: number;
  deliveredOrderCOGS: number;
  courierShippingCosts: number;
  grossProfit: number;
  totalOperatingExpenses: number;
  totalAdditionalIncomes: number;
  netProfit: number;
  netMarginPct: number;
  deliveredOrdersCount: number;
}
interface FinanceData {
  summary: FinanceSummary;
  expenseCategoryBreakdown: Record<string, number>;
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: FinanceData };

export function ProfitView({ d, days, now, onNavigate }: { d: Dashboard; days: number; now: number; onNavigate: (tab: NavTab) => void }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const from = new Date(startOfDay(now) - (days - 1) * DAY).toISOString();
    const to = new Date(now).toISOString();
    fetch(`/api/admin/finances?timeframe=custom&startDate=${encodeURIComponent(from)}&endDate=${encodeURIComponent(to)}`, {
      signal: controller.signal,
      cache: 'no-store'
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) throw new Error(json?.error || `HTTP ${res.status}`);
        setState({ status: 'ready', data: json as FinanceData });
      })
      .catch((err: Error) => {
        if (err.name === 'AbortError') return;
        setState({ status: 'error', message: err.message });
      });
    return () => controller.abort();
  }, [days, now]);

  const loading = state.status === 'loading';

  return (
    <div className="space-y-6">
      {/* Estimated profit on every real sale — works instantly from catalog buying prices */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label="Estimated profit" value={formatCurrency(d.estProfit)} sub={`${d.estMargin.toFixed(0)}% margin on all sales`} tone={d.estProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'} />
        <Stat label="Revenue" value={formatCurrency(d.revenue)} sub={`${d.orderCount} orders`} />
        <Stat label="Discounts given" value={formatCurrency(d.discountGiven)} />
        <Stat label="Cost data coverage" value={`${Math.round(d.costCoverage * 100)}%`} sub="Sales with a buying price" tone={d.costCoverage >= 0.8 ? 'text-emerald-700' : 'text-amber-700'} />
      </div>
      {d.costCoverage < 0.8 && d.orderCount > 0 && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <TriangleAlert className="w-4 h-4 mt-px shrink-0" />
          <span>
            Only {Math.round(d.costCoverage * 100)}% of sales have a buying price, so profit looks higher than it really is. Add the buying price to your products for accurate numbers.{' '}
            <button onClick={() => onNavigate('products')} className="font-bold underline cursor-pointer">
              Open products
            </button>
          </span>
        </p>
      )}

      <Panel
        title="Profit & loss (delivered orders)"
        subtitle="Real money in and out for this period — the same figures as your Finances page"
        icon={Landmark}
        action={
          <button onClick={() => onNavigate('finances')} className="text-xs font-bold hover:underline cursor-pointer shrink-0">
            Full finances →
          </button>
        }
      >
        {loading && <div className="h-48 rounded-xl bg-stone-100 motion-safe:animate-pulse" aria-label="Loading finances" />}
        {state.status === 'error' && <Empty text={`Could not load finances (${state.message}).`} />}
        {state.status === 'ready' && <PnL data={state.data} />}
      </Panel>

      {state.status === 'ready' && Object.keys(state.data.expenseCategoryBreakdown).length > 0 && (
        <Panel title="Where the money goes" subtitle="Operating expenses by category">
          <ul className="space-y-3.5">
            {Object.entries(state.data.expenseCategoryBreakdown)
              .sort((a, b) => b[1] - a[1])
              .map(([cat, amt], _i, all) => (
                <BarRow key={cat} label={cat} value={formatCurrency(amt)} pct={(amt / Math.max(all[0][1], 1)) * 100} color="bg-rose-500" />
              ))}
          </ul>
        </Panel>
      )}
      <Note>
        P&amp;L counts only delivered/completed orders (cash actually earned). &quot;Estimated profit&quot; counts every non-cancelled sale using each product&apos;s buying price, so it includes orders still in progress.
      </Note>
    </div>
  );
}

function PnL({ data }: { data: FinanceData }) {
  const s = data.summary;
  const base = Math.max(s.netDeliveredRevenue, 1);
  const rows: { label: string; value: number; sign: '+' | '−' | '='; color: string; strong?: boolean }[] = [
    { label: 'Delivered revenue', value: s.netDeliveredRevenue, sign: '+', color: 'bg-stone-900' },
    { label: 'Product cost', value: s.deliveredOrderCOGS, sign: '−', color: 'bg-orange-500' },
    { label: 'Courier / shipping cost', value: s.courierShippingCosts, sign: '−', color: 'bg-orange-400' },
    { label: 'Gross profit', value: s.grossProfit, sign: '=', color: 'bg-emerald-600', strong: true },
    { label: 'Other income', value: s.totalAdditionalIncomes, sign: '+', color: 'bg-emerald-400' },
    { label: 'Operating expenses', value: s.totalOperatingExpenses, sign: '−', color: 'bg-rose-500' },
    { label: 'Net profit', value: s.netProfit, sign: '=', color: s.netProfit >= 0 ? 'bg-emerald-700' : 'bg-rose-700', strong: true }
  ];
  if (s.deliveredOrdersCount === 0 && s.totalOperatingExpenses === 0) return <Empty text="No delivered orders or expenses in this period." />;
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.label} className={`flex items-center gap-3 ${r.strong ? 'pt-2 mt-1 border-t border-stone-200' : ''}`}>
          <span className="w-4 text-center font-mono text-sm font-bold text-stone-400">{r.sign}</span>
          <span className={`w-44 shrink-0 text-xs ${r.strong ? 'font-bold text-stone-900' : 'font-semibold text-stone-600'}`}>{r.label}</span>
          <div className="flex-1 h-2.5 rounded-full bg-stone-100 overflow-hidden">
            <div className={`h-full rounded-full ${r.color}`} style={{ width: `${Math.min(Math.max((Math.abs(r.value) / base) * 100, r.value === 0 ? 0 : 2), 100)}%` }} />
          </div>
          <span className={`w-28 text-right font-mono text-sm ${r.strong ? 'font-black' : 'font-bold'} ${r.strong && r.value < 0 ? 'text-rose-600' : 'text-stone-900'}`}>{formatCurrency(r.value)}</span>
        </div>
      ))}
      <p className="pt-2 text-xs text-stone-500">
        Net margin: <span className={`font-mono font-bold ${s.netMarginPct >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{s.netMarginPct.toFixed(1)}%</span> across {s.deliveredOrdersCount} delivered order{s.deliveredOrdersCount === 1 ? '' : 's'}
      </p>
    </div>
  );
}
