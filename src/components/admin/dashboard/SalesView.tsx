'use client';

import React from 'react';
import { CalendarClock, CreditCard, Layers, MapPin, Ticket } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { Dashboard } from '@/lib/dashboardMetrics';
import { BarRow, Empty, Note, Panel, Stat } from './ui';
import { TrendChart } from './TrendChart';

function Heatmap({ d }: { d: Dashboard }) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px]">
        <div className="grid gap-[3px]" style={{ gridTemplateColumns: '36px repeat(24, minmax(0, 1fr))' }}>
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-center text-[9px] font-mono text-stone-400">
              {h % 3 === 0 ? h : ''}
            </span>
          ))}
          {d.heatmap.map((row, di) => (
            <React.Fragment key={days[di]}>
              <span className="text-[10px] font-bold text-stone-500 flex items-center">{days[di]}</span>
              {row.map((n, h) => (
                <span
                  key={h}
                  title={`${days[di]} ${h}:00 — ${n} order${n === 1 ? '' : 's'}`}
                  className="aspect-square rounded-[3px] bg-[#9B050B]"
                  style={{ opacity: n === 0 ? 0.06 : 0.2 + (n / Math.max(d.heatmapMax, 1)) * 0.8 }}
                />
              ))}
            </React.Fragment>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-[10px] text-stone-400">
          <span>Hour of day (0–23) · last 90 days</span>
          <span className="flex items-center gap-1.5">
            Fewer
            {[0.1, 0.35, 0.6, 0.85, 1].map((o) => (
              <span key={o} className="h-2.5 w-2.5 rounded-[3px] bg-[#9B050B]" style={{ opacity: o }} />
            ))}
            More
          </span>
        </div>
      </div>
    </div>
  );
}

export function SalesView({ d, periodLabel }: { d: Dashboard; periodLabel: string }) {
  const maxOf = (rows: { revenue: number }[]) => Math.max(...rows.map((r) => r.revenue), 1);
  const dayMax = Math.max(...d.weekdays.map((w) => w.revenue), 1);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label="Revenue" value={formatCurrency(d.revenue)} sub={`${d.orderCount} orders`} />
        <Stat label="Items sold" value={String(d.units)} sub={d.orderCount ? `${(d.units / d.orderCount).toFixed(1)} per order` : undefined} />
        <Stat label="Avg order value" value={formatCurrency(d.aov)} />
        <Stat label="Discounts given" value={formatCurrency(d.discountGiven)} sub={`${d.couponShare.toFixed(0)}% of orders used a code`} tone={d.couponShare >= 50 ? 'text-amber-700' : 'text-stone-900'} />
      </div>

      <TrendChart buckets={d.buckets} total={d.revenue} orderCount={d.orderCount} label={periodLabel} height={288} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel title="When customers buy" subtitle={d.peak ? `Busiest: ${d.peak.day} around ${d.peak.hour}` : 'Not enough orders yet'} icon={CalendarClock} className="lg:col-span-2">
          {d.heatmapMax === 0 ? <Empty text="No sales in the last 90 days." /> : <Heatmap d={d} />}
        </Panel>
        <Panel title="Sales by weekday" subtitle="Last 90 days" icon={CalendarClock}>
          <ul className="space-y-3">
            {d.weekdays.map((w) => (
              <BarRow key={w.label} label={w.label} value={formatCurrency(w.revenue)} sub={`${w.orders}`} pct={(w.revenue / dayMax) * 100} color="bg-stone-900" />
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <Panel title="By category" subtitle="Revenue and profit" icon={Layers}>
          {d.categories.length === 0 ? (
            <Empty text="No sales in this period." />
          ) : (
            <ul className="space-y-3.5">
              {d.categories.map((c) => (
                <BarRow key={c.name} label={c.name} value={formatCurrency(c.revenue)} sub={c.profit > 0 ? `${formatCurrency(c.profit)} profit` : undefined} pct={(c.revenue / maxOf(d.categories)) * 100} />
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Payment methods" icon={CreditCard}>
          {d.payments.length === 0 ? (
            <Empty text="No sales in this period." />
          ) : (
            <ul className="space-y-3.5">
              {d.payments.map((p) => (
                <BarRow key={p.name} label={p.name} value={formatCurrency(p.revenue)} sub={`${p.orders}`} pct={(p.revenue / maxOf(d.payments)) * 100} color="bg-[#9B050B]" />
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Top locations" icon={MapPin}>
          {d.locations.length === 0 ? (
            <Empty text="No sales in this period." />
          ) : (
            <ul className="space-y-3.5">
              {d.locations.map((l) => (
                <BarRow key={l.name} label={l.name} value={formatCurrency(l.revenue)} sub={`${l.orders}`} pct={(l.revenue / maxOf(d.locations)) * 100} color="bg-blue-600" />
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Discount codes" subtitle="Cost of promotions" icon={Ticket}>
          {d.coupons.length === 0 ? (
            <Empty text="No codes used in this period." />
          ) : (
            <ul className="space-y-3.5">
              {d.coupons.map((c) => (
                <BarRow key={c.code} label={c.code} value={formatCurrency(c.discount)} sub={`${c.orders} order${c.orders === 1 ? '' : 's'}`} pct={(c.discount / Math.max(...d.coupons.map((x) => x.discount), 1)) * 100} color="bg-amber-500" />
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <Note>Cancelled, returned, refunded and failed orders are not counted as sales.</Note>
    </div>
  );
}
