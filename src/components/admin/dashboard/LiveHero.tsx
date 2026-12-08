'use client';

import React from 'react';
import { ArrowRight, Clock, Flame, ShieldAlert, TrendingUp } from 'lucide-react';
import type { OrderRecord } from '@/context/CartContext';
import { formatCurrency } from '@/lib/utils';
import { DAY, HOUR, type LiveStats, type NavTab } from '@/lib/dashboardMetrics';
import { Delta } from './ui';

function age(ms: number): string {
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / 60000))}m`;
  if (ms < DAY) return `${Math.round(ms / HOUR)}h`;
  return `${Math.floor(ms / DAY)}d`;
}

export function LiveHero({
  live,
  onNavigate,
  onUpdateOrderStatus,
  onSelectOrderReceipt
}: {
  live: LiveStats;
  onNavigate: (tab: NavTab) => void;
  onUpdateOrderStatus: (id: string, s: OrderRecord['status']) => void;
  onSelectOrderReceipt: (o: OrderRecord) => void;
}) {
  const p = live.pending;
  const m = live.month;
  const urgent = p.overdue > 0 || p.unverified > 0;
  const clear = p.count === 0;

  return (
    <section aria-label="Live business status" className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      {/* Pending orders — the first thing the owner sees */}
      <div
        className={`xl:col-span-3 rounded-2xl border p-5 sm:p-6 shadow-xs ${
          clear ? 'bg-emerald-50/50 border-emerald-200' : urgent ? 'bg-rose-50/60 border-rose-200' : 'bg-amber-50/60 border-amber-200'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#9B050B] opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#9B050B]" />
              </span>
              Live · Orders waiting for you
            </p>
            <div className="mt-2 flex items-end gap-3">
              <span className="font-mono text-5xl sm:text-6xl font-black leading-none text-stone-900">{p.count}</span>
              <span className="pb-1.5 text-sm text-stone-600">
                {clear ? 'All caught up' : <>worth <strong className="font-mono">{formatCurrency(p.value)}</strong></>}
              </span>
            </div>
          </div>
          <button
            onClick={() => onNavigate('orders')}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 px-4 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            Process orders <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {(p.overdue > 0 || p.unverified > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {p.overdue > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-100 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-800">
                <Flame className="w-3.5 h-3.5" /> {p.overdue} waiting over 24h
              </span>
            )}
            {p.unverified > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-100 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-800">
                <ShieldAlert className="w-3.5 h-3.5" /> {p.unverified} payment{p.unverified > 1 ? 's' : ''} to verify
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/70 border border-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-700">
              <Clock className="w-3.5 h-3.5" /> Oldest: {age(p.oldestMs)}
            </span>
          </div>
        )}

        {p.byStatus.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {p.byStatus.map((s) => (
              <button
                key={s.status}
                onClick={() => onNavigate('orders')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-stone-200 hover:border-stone-400 px-2.5 py-1 text-[11px] font-semibold text-stone-700 transition-colors cursor-pointer"
              >
                {s.status}
                <span className="font-mono font-bold text-stone-900">{s.count}</span>
              </button>
            ))}
          </div>
        )}

        {p.oldest.length > 0 && (
          <ul className="mt-5 divide-y divide-stone-200/70 rounded-xl bg-white border border-stone-200 overflow-hidden">
            {p.oldest.map(({ order, ageMs, next }) => (
              <li key={order.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className={`w-9 shrink-0 text-center font-mono text-[11px] font-bold ${ageMs > DAY ? 'text-rose-600' : 'text-stone-500'}`}>{age(ageMs)}</span>
                <button onClick={() => onSelectOrderReceipt(order)} className="min-w-0 flex-1 text-left cursor-pointer">
                  <p className="truncate text-xs font-bold text-stone-900">
                    <span className="font-mono text-[#9B050B]">#{order.id}</span> · {order.shippingAddress.fullName}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {order.status} · {formatCurrency(order.total)}
                  </p>
                </button>
                {next ? (
                  <button
                    onClick={() => onUpdateOrderStatus(order.id, next)}
                    className="shrink-0 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-900 hover:text-white hover:border-stone-900 px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Mark {next}
                  </button>
                ) : (
                  <button
                    onClick={() => onSelectOrderReceipt(order)}
                    className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    Review
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Sales focus */}
      <div className="xl:col-span-2 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">
          <TrendingUp className="w-3.5 h-3.5" /> Sales focus
        </p>

        <div className="mt-3 grid grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] font-semibold text-stone-500">Today</p>
            <p className="mt-1 font-mono text-2xl font-black leading-none">{formatCurrency(live.today.revenue)}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <Delta info={live.today.delta} />
              <span className="text-[10px] text-stone-400">vs yesterday</span>
            </div>
            <p className="mt-1.5 text-[11px] text-stone-500">
              {live.today.orders} order{live.today.orders === 1 ? '' : 's'} · daily avg {formatCurrency(live.today.avgPerDay)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-stone-500">{m.label} so far</p>
            <p className="mt-1 font-mono text-2xl font-black leading-none">{formatCurrency(m.revenue)}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <Delta info={m.delta} />
              <span className="text-[10px] text-stone-400">vs same days last month</span>
            </div>
            <p className="mt-1.5 text-[11px] text-stone-500">{m.orders} orders this month</p>
          </div>
        </div>

        <div className="mt-5 border-t border-stone-100 pt-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600">
            <span>Progress to last month&apos;s total</span>
            <span className="font-mono text-stone-900">
              {formatCurrency(m.revenue)} / {formatCurrency(m.lastMonthTotal)}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${m.progressPct >= 100 ? 'bg-emerald-500' : 'bg-stone-900'}`}
              style={{ width: `${Math.min(Math.max(m.progressPct, m.revenue > 0 ? 2 : 0), 100)}%` }}
            />
          </div>
          {m.projected !== null && m.projectedDelta ? (
            <p className="text-xs text-stone-600">
              At this pace you will finish {m.label} at <strong className="font-mono text-stone-900">{formatCurrency(m.projected)}</strong>
              {m.lastMonthTotal > 0 && (
                <>
                  {' '}
                  (<span className={m.projectedDelta.tone === 'down' ? 'text-rose-600 font-bold' : 'text-emerald-700 font-bold'}>{m.projectedDelta.label}</span> vs last month)
                </>
              )}
              .
            </p>
          ) : (
            <p className="text-xs text-stone-400">Forecast appears after the first 3 days of the month.</p>
          )}
        </div>
      </div>
    </section>
  );
}
