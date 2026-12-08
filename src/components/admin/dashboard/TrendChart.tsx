'use client';

import React, { useState } from 'react';
import { formatCurrency } from '@/lib/utils';
import { compact, type Bucket } from '@/lib/dashboardMetrics';
import { Panel } from './ui';

export function TrendChart({
  buckets,
  total,
  orderCount,
  label,
  height = 224,
  className = ''
}: {
  buckets: Bucket[];
  total: number;
  orderCount: number;
  label: string;
  height?: number;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...buckets.map((b) => b.revenue), 1);
  const ordersMax = Math.max(...buckets.map((b) => b.orders), 1);
  const shown = hover !== null ? buckets[hover] : null;
  const grid = [1, 0.75, 0.5, 0.25, 0];
  const empty = buckets.every((b) => b.revenue === 0);

  return (
    <Panel
      title="Sales trend"
      subtitle={
        shown
          ? `${shown.label} · ${formatCurrency(shown.revenue)} · ${shown.orders} order${shown.orders === 1 ? '' : 's'}`
          : `${formatCurrency(total)} from ${orderCount} orders · ${label}`
      }
      className={className}
      action={
        <div className="hidden sm:flex items-center gap-4 text-[11px] text-stone-500 font-semibold">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-stone-900" /> Revenue
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 rounded bg-[#9B050B]" /> Orders
          </span>
        </div>
      }
    >
      {empty ? (
        <div className="flex items-center justify-center text-xs text-stone-400" style={{ height }}>
          No sales in this period yet.
        </div>
      ) : (
        <div className="flex gap-3">
          <div className="flex flex-col justify-between text-[10px] font-mono text-stone-400 text-right w-9 shrink-0" style={{ height }}>
            {grid.map((g) => (
              <span key={g} className="leading-none">
                {compact(max * g)}
              </span>
            ))}
          </div>
          <div className="flex-1 min-w-0">
            <div className="relative" style={{ height }} onMouseLeave={() => setHover(null)} role="img" aria-label={`Revenue and orders, ${label}`}>
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                {grid.map((g) => (
                  <div key={g} className={`border-t ${g === 0 ? 'border-stone-300' : 'border-dashed border-stone-200'}`} />
                ))}
              </div>
              <div className="absolute inset-0 flex items-end gap-[3px]">
                {buckets.map((b, i) => {
                  const h = b.revenue === 0 ? 1 : Math.max(3, (b.revenue / max) * 100);
                  return (
                    <button
                      key={i}
                      type="button"
                      onMouseEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      aria-label={`${b.label}: ${formatCurrency(b.revenue)}, ${b.orders} orders`}
                      className="group flex-1 h-full flex items-end focus:outline-none cursor-default"
                    >
                      <span
                        className={`w-full rounded-t transition-colors ${
                          hover === i ? 'bg-[#9B050B]' : b.revenue === 0 ? 'bg-stone-200' : 'bg-stone-900 group-hover:bg-stone-700'
                        }`}
                        style={{ height: `${h}%` }}
                      />
                    </button>
                  );
                })}
              </div>
              {buckets.length > 1 && (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                  <polyline
                    points={buckets.map((b, i) => `${((i + 0.5) / buckets.length) * 100},${96 - (b.orders / ordersMax) * 90}`).join(' ')}
                    fill="none"
                    stroke="#9B050B"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}
            </div>
            <div className="flex justify-between mt-2 text-[10px] font-mono text-stone-400">
              <span>{buckets[0]?.label}</span>
              <span>{buckets[Math.floor(buckets.length / 2)]?.label}</span>
              <span>{buckets[buckets.length - 1]?.label}</span>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
