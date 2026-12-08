'use client';

import React from 'react';
import { Archive, Hourglass, Package, PackageX, Trophy } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { LOW_STOCK, type Dashboard, type NavTab, type ProductStat } from '@/lib/dashboardMetrics';
import { SmartImage } from '@/components/ui/SmartImage';
import type { Product } from '@/data/products';
import { Empty, Note, Panel, Stat } from './ui';

function Thumb({ p }: { p: Product }) {
  const cover = p.images?.[0];
  return (
    <div className="relative h-11 w-9 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
      {cover ? <SmartImage src={cover} alt={p.name} fill sizes="36px" className="object-cover" /> : <Package className="absolute inset-0 m-auto h-4 w-4 text-stone-400" />}
    </div>
  );
}

function marginPct(r: ProductStat) {
  return r.revenue > 0 ? (r.profit / r.revenue) * 100 : 0;
}

export function ProductsView({ d, onNavigate }: { d: Dashboard; onNavigate: (tab: NavTab) => void }) {
  const inv = d.inventory;
  const stockOf = (p: Product) => p.stock ?? 10;
  const potential = inv.retailValue - inv.costValue;
  const goProducts = (
    <button onClick={() => onNavigate('products')} className="text-xs font-bold hover:underline cursor-pointer shrink-0">
      Manage →
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label="Stock value (cost)" value={formatCurrency(inv.costValue)} sub="Money tied up in stock" />
        <Stat label="Stock value (retail)" value={formatCurrency(inv.retailValue)} sub={potential > 0 ? `${formatCurrency(potential)} potential profit` : undefined} />
        <Stat label="Out of stock" value={String(inv.out)} tone={inv.out > 0 ? 'text-rose-700' : 'text-emerald-700'} sub={`${inv.low} running low`} />
        <Stat label="Idle stock (90d)" value={formatCurrency(inv.deadStockValue)} tone={inv.deadStock.length ? 'text-amber-700' : 'text-stone-900'} sub={`${inv.deadStock.length} products not sold`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel title="Best sellers" subtitle="Units sold this period, with profit" icon={Trophy} className="lg:col-span-2" action={goProducts}>
          {d.topProducts.length === 0 ? (
            <Empty text="No product sales in this period." />
          ) : (
            <ol className="divide-y divide-stone-100">
              {d.topProducts.map((r, i) => (
                <li key={r.product.id} className="flex items-center gap-3 py-3">
                  <span className="w-5 text-center font-mono text-xs font-bold text-stone-400">{i + 1}</span>
                  <Thumb p={r.product} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{r.product.name}</p>
                    <p className="text-[11px] text-stone-500">
                      {r.product.category} · {stockOf(r.product) <= 0 ? 'Out of stock' : `${stockOf(r.product)} in stock`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold">{r.units} sold</p>
                    <p className="text-[11px] text-stone-500">{formatCurrency(r.revenue)}</p>
                  </div>
                  <div className="hidden sm:block w-20 text-right">
                    {r.costKnown ? (
                      <>
                        <p className={`font-mono text-sm font-bold ${r.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatCurrency(r.profit)}</p>
                        <p className="text-[10px] text-stone-400">{marginPct(r).toFixed(0)}% margin</p>
                      </>
                    ) : (
                      <p className="text-[10px] text-stone-400">No buying price</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Running out soon" subtitle="Days of stock left at current pace" icon={Hourglass} action={goProducts}>
          {inv.forecast.length === 0 ? (
            <Empty text="No product is about to run out." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {inv.forecast.map((f) => {
                const days = Math.max(1, Math.round(f.daysLeft));
                const tone = days <= 7 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200';
                return (
                  <li key={f.product.id} className="flex items-center gap-3 py-2.5">
                    <Thumb p={f.product} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">{f.product.name}</p>
                      <p className="text-[11px] text-stone-500">
                        {f.stock} left · sells {f.perDay < 1 ? f.perDay.toFixed(1) : Math.round(f.perDay)}/day
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold ${tone}`}>{days}d</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Highest margin" subtitle="Products that earn you the most per sale" icon={Trophy}>
          {d.marginBest.length === 0 ? (
            <Empty text="Add buying prices to see margins." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {d.marginBest.map((r) => (
                <li key={r.product.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <span className="truncate font-semibold">{r.product.name}</span>
                  <span className="font-mono font-bold text-emerald-700 shrink-0">{marginPct(r).toFixed(0)}%</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Lowest margin" subtitle="Consider raising the price or cost" icon={PackageX}>
          {d.marginWorst.length === 0 ? (
            <Empty text="Add buying prices to see margins." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {d.marginWorst.map((r) => (
                <li key={r.product.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <span className="truncate font-semibold">{r.product.name}</span>
                  <span className={`font-mono font-bold shrink-0 ${marginPct(r) < 20 ? 'text-rose-600' : 'text-amber-700'}`}>{marginPct(r).toFixed(0)}%</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Needs restocking" subtitle={`Out of stock or under ${LOW_STOCK} units`} icon={PackageX} action={goProducts}>
          {inv.needs.length === 0 ? (
            <Empty text="All products are well stocked." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {inv.needs.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <Thumb p={p} />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold">{p.name}</span>
                  <span className={`shrink-0 font-mono text-xs font-bold ${stockOf(p) <= 0 ? 'text-rose-600' : 'text-amber-600'}`}>{stockOf(p) <= 0 ? 'Out' : `${stockOf(p)} left`}</span>
                </li>
              ))}
              {inv.needs.length > 8 && <li className="pt-2.5 text-[11px] text-stone-400">+{inv.needs.length - 8} more</li>}
            </ul>
          )}
        </Panel>
        <Panel title="Not selling" subtitle="In stock but no sales in 90 days" icon={Archive} action={goProducts}>
          {inv.deadStock.length === 0 ? (
            <Empty text="Everything in stock has sold recently." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {inv.deadStock.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <Thumb p={p} />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold">{p.name}</span>
                  <span className="shrink-0 font-mono text-xs font-bold text-stone-500">{stockOf(p)} units</span>
                </li>
              ))}
              {inv.deadStock.length > 8 && <li className="pt-2.5 text-[11px] text-stone-400">+{inv.deadStock.length - 8} more</li>}
            </ul>
          )}
        </Panel>
      </div>
      <Note>Forecasts assume sales continue at the last 30 days&apos; pace. Margins use each product&apos;s buying price; products without one are skipped.</Note>
    </div>
  );
}
