'use client';

import React from 'react';
import {
  Wallet,
  ShoppingBag,
  Receipt,
  Users,
  CheckCircle2,
  Ban,
  Layers,
  Eye,
  ChevronRight,
  ArrowUpRight,
  Lightbulb,
  CircleAlert,
  TriangleAlert,
  CircleCheck,
  Info
} from 'lucide-react';
import type { OrderRecord } from '@/context/CartContext';
import { formatCurrency } from '@/lib/utils';
import { ORDER_STATUSES } from '@/lib/orderStatuses';
import {
  DONE_STAGE,
  NEW_STAGE,
  PREP_STAGE,
  TRANSIT_STAGE,
  orderTime,
  type Dashboard,
  type Insight,
  type LiveStats,
  type InsightTone,
  type NavTab
} from '@/lib/dashboardMetrics';
import { BarRow, Delta, Gauge, Panel, Spark } from './ui';
import { TrendChart } from './TrendChart';
import { LiveHero } from './LiveHero';

function statusTone(status: string): string {
  if (DONE_STAGE.has(status)) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (TRANSIT_STAGE.has(status)) return 'bg-blue-50 text-blue-700 border-blue-200';
  if (NEW_STAGE.has(status) || PREP_STAGE.has(status)) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

const TONE: Record<InsightTone, { box: string; icon: React.ComponentType<{ className?: string }>; iconColor: string }> = {
  bad: { box: 'border-rose-200 bg-rose-50/60', icon: CircleAlert, iconColor: 'text-rose-600' },
  warn: { box: 'border-amber-200 bg-amber-50/60', icon: TriangleAlert, iconColor: 'text-amber-600' },
  good: { box: 'border-emerald-200 bg-emerald-50/60', icon: CircleCheck, iconColor: 'text-emerald-600' },
  info: { box: 'border-stone-200 bg-stone-50', icon: Info, iconColor: 'text-stone-500' }
};

export function InsightCard({ i, onNavigate }: { i: Insight; onNavigate: (tab: NavTab) => void }) {
  const t = TONE[i.tone];
  const Icon = t.icon;
  return (
    <li className={`flex gap-3 rounded-xl border p-3.5 ${t.box}`}>
      <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${t.iconColor}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-stone-900">{i.title}</p>
        <p className="mt-0.5 text-xs text-stone-600 leading-relaxed">{i.detail}</p>
        {i.tab && (
          <button
            onClick={() => onNavigate(i.tab as NavTab)}
            className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-stone-900 hover:underline cursor-pointer"
          >
            {i.cta || 'Open'} <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </li>
  );
}

export function SummaryView({
  d,
  live,
  periodLabel,
  recent,
  onSelectOrderReceipt,
  onUpdateOrderStatus,
  onNavigate
}: {
  d: Dashboard;
  live: LiveStats;
  periodLabel: string;
  recent: OrderRecord[];
  onSelectOrderReceipt: (o: OrderRecord) => void;
  onUpdateOrderStatus: (id: string, s: OrderRecord['status']) => void;
  onNavigate: (tab: NavTab) => void;
}) {
  const kpis = [
    { label: 'Revenue', value: formatCurrency(d.revenue), delta: d.deltas.revenue, icon: Wallet, accent: 'bg-stone-900 text-[#F2C76E]', spark: d.buckets.map((b) => b.revenue), color: '#1c1917' },
    { label: 'Orders', value: String(d.orderCount), delta: d.deltas.orders, icon: ShoppingBag, accent: 'bg-blue-50 text-blue-700', spark: d.buckets.map((b) => b.orders), color: '#1d4ed8' },
    { label: 'Avg order value', value: formatCurrency(d.aov), delta: d.deltas.aov, icon: Receipt, accent: 'bg-purple-50 text-purple-700', spark: d.buckets.map((b) => (b.orders ? b.revenue / b.orders : 0)), color: '#7e22ce' },
    { label: 'Customers', value: String(d.customers), delta: d.deltas.customers, icon: Users, accent: 'bg-teal-50 text-teal-700', note: `${d.newCustomers} new · ${d.returningCustomers} returning` },
    { label: 'Delivered rate', value: `${d.deliveredRate.toFixed(0)}%`, delta: d.deltas.delivered, icon: CheckCircle2, accent: 'bg-emerald-50 text-emerald-700', note: 'Of orders placed' },
    { label: 'Cancel / return', value: `${d.problemRate.toFixed(0)}%`, delta: d.deltas.problems, invert: true, icon: Ban, accent: 'bg-rose-50 text-rose-700', note: 'Of orders placed' }
  ];
  const total = Math.max(d.allOrderCount, 1);

  return (
    <div className="space-y-6">
      {/* Live: pending orders + sales focus (independent of the period picker) */}
      <LiveHero live={live} onNavigate={onNavigate} onUpdateOrderStatus={onUpdateOrderStatus} onSelectOrderReceipt={onSelectOrderReceipt} />

      {/* Health + insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel title="Business health" subtitle="Overall score from sales, delivery, stock and loyalty" icon={Lightbulb}>
          <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
            <Gauge score={d.health.score} />
            <ul className="w-full space-y-3">
              {d.health.parts.length === 0 && <li className="text-xs text-stone-400">Place a few more orders to unlock your score.</li>}
              {d.health.parts.map((p) => (
                <li key={p.label} title={p.hint} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-stone-700">
                    <span>{p.label}</span>
                    <span className="font-mono">{Math.round(p.score)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${p.score >= 75 ? 'bg-emerald-500' : p.score >= 50 ? 'bg-amber-400' : 'bg-rose-500'}`}
                      style={{ width: `${Math.max(p.score, 3)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel
          title="What needs your attention"
          subtitle={d.insights.length ? `${d.insights.length} recommendation${d.insights.length > 1 ? 's' : ''} based on your real data` : 'Everything looks fine'}
          icon={Lightbulb}
          className="lg:col-span-2"
        >
          {d.insights.length === 0 ? (
            <p className="py-8 text-center text-xs text-stone-400">No issues found. Keep it up!</p>
          ) : (
            <ul className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {d.insights.slice(0, 6).map((i) => (
                <InsightCard key={i.title} i={i} onNavigate={onNavigate} />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-2xl border border-stone-200 shadow-xs p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 leading-tight">{k.label}</span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${k.accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="font-mono text-xl sm:text-2xl font-black leading-none tracking-tight">{k.value}</div>
              <Delta info={k.delta} invert={'invert' in k ? k.invert : false} />
              {'spark' in k && k.spark ? <Spark values={k.spark} color={k.color} /> : <p className="text-[11px] text-stone-500 h-7 flex items-end">{k.note}</p>}
            </div>
          );
        })}
      </div>

      {/* Trend + pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <TrendChart className="lg:col-span-2" buckets={d.buckets} total={d.revenue} orderCount={d.orderCount} label={periodLabel} />
        <Panel
          title="Order pipeline"
          subtitle="Where this period's orders stand"
          icon={Layers}
          action={
            <button onClick={() => onNavigate('orders')} className="text-xs font-bold hover:underline cursor-pointer shrink-0">
              Open →
            </button>
          }
        >
          <ul className="space-y-3.5">
            {d.pipeline.map((s) => (
              <BarRow key={s.key} label={s.key} value={String(s.count)} sub={`${Math.round((s.count / total) * 100)}%`} pct={(s.count / total) * 100} color={s.color} />
            ))}
          </ul>
        </Panel>
      </div>

      {/* Recent orders */}
      <Panel
        title="Recent orders"
        subtitle={`Latest ${recent.length} from checkout`}
        action={
          <button
            onClick={() => onNavigate('orders')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 border border-stone-200 text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
          >
            View all <ChevronRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-[11px] uppercase tracking-wider text-stone-500">
                <th className="pb-2.5 font-semibold">Order</th>
                <th className="pb-2.5 font-semibold">Customer</th>
                <th className="pb-2.5 font-semibold text-right">Total</th>
                <th className="pb-2.5 pl-4 font-semibold">Status</th>
                <th className="pb-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {recent.map((order) => (
                <tr key={order.id} className="hover:bg-stone-50 transition-colors">
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <button onClick={() => onSelectOrderReceipt(order)} className="font-mono font-bold text-[#9B050B] hover:underline cursor-pointer">
                      #{order.id}
                    </button>
                    <p className="text-[10px] text-stone-400 mt-0.5">{new Date(orderTime(order)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                  </td>
                  <td className="py-3 pr-3">
                    <p className="font-bold text-stone-900">{order.shippingAddress.fullName}</p>
                    <p className="font-mono text-[11px] text-stone-500">{order.shippingAddress.phone}</p>
                  </td>
                  <td className="py-3 pr-3 text-right">
                    <p className="font-mono font-bold">{formatCurrency(order.total)}</p>
                    <p className="text-[10px] text-stone-400">{order.paymentMethod || 'Cash on Delivery'}</p>
                  </td>
                  <td className="py-3 pl-4">
                    <select
                      value={order.status}
                      onChange={(e) => onUpdateOrderStatus(order.id, e.target.value as OrderRecord['status'])}
                      aria-label={`Status for order ${order.id}`}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-stone-900/20 cursor-pointer ${statusTone(order.status)}`}
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                      {!(ORDER_STATUSES as readonly string[]).includes(order.status) && <option value={order.status}>{order.status}</option>}
                    </select>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => onSelectOrderReceipt(order)}
                      aria-label={`View order ${order.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))}
              {recent.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-stone-500">
                    No orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
