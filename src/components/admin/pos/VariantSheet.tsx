'use client';

import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Product } from '@/data/products';
import { formatCurrency } from '@/lib/utils';
import { buildOptions, lineKey } from './posModel';

/** Tap a size to add one piece. Stays open so several sizes/colors can be rung up quickly. */
export function VariantSheet({
  product,
  qtyOf,
  onAdd,
  onClose
}: {
  product: Product;
  qtyOf: (color: string, size: string) => number;
  onAdd: (color: string, size: string) => void;
  onClose: () => void;
}) {
  const options = React.useMemo(() => {
    const soldOut = (o: ReturnType<typeof buildOptions>[number]) => o.sizes.every((s) => s.stock !== undefined && s.stock <= 0);
    return [...buildOptions(product)].sort((x, y) => Number(soldOut(x)) - Number(soldOut(y)));
  }, [product]);
  const [color, setColor] = useState(options[0]?.color ?? '');
  const active = options.find((o) => o.color === color) ?? options[0];
  const colorTotal = (c: string) => active && options.find((o) => o.color === c)?.sizes.reduce((s, z) => s + qtyOf(c, z.size), 0);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-stone-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Choose options for ${product.name}`} className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl sm:rounded-[32px]">
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400">{product.code || 'Choose options'}</p>
            <h3 className="mt-0.5 line-clamp-2 text-base font-bold text-stone-900">{product.name}</h3>
          </div>
          <button onClick={onClose} aria-label="Close" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {options.length > 1 && (
            <div>
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-stone-500">Color</p>
              <div className="flex flex-wrap gap-2">
                {options.map((o) => {
                  const n = colorTotal(o.color) ?? 0;
                  const on = o.color === color;
                  return (
                    <button key={o.color} onClick={() => setColor(o.color)} aria-pressed={on} className={`inline-flex h-11 items-center gap-2 rounded-full border pl-2.5 pr-4 text-sm font-semibold cursor-pointer ${on ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 bg-white text-stone-800 hover:border-stone-900'}`}>
                      <span className="h-6 w-6 rounded-full border border-black/10" style={{ backgroundColor: o.hex }} />
                      {o.color}
                      {o.sizes.every((s) => s.stock !== undefined && s.stock <= 0) && <span className="text-[11px] font-medium opacity-60">Sold out</span>}
                      {n > 0 && <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${on ? 'bg-white text-stone-900' : 'bg-[#9B050B] text-white'}`}>{n}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-stone-500">Size · tap to add</p>
            <ul className="grid grid-cols-2 gap-2.5">
              {active?.sizes.map((s) => {
                const qty = qtyOf(active.color, s.size);
                const out = s.stock !== undefined && s.stock <= 0;
                const atMax = s.stock !== undefined && qty >= s.stock;
                return (
                  <li key={lineKey(product.id, active.color, s.size)}>
                    <button
                      onClick={() => onAdd(active.color, s.size)}
                      disabled={out || atMax}
                      className={`relative flex w-full flex-col items-start rounded-3xl border-2 p-4 text-left transition-all active:scale-95 ${out || atMax ? 'cursor-not-allowed border-stone-200 bg-stone-50 opacity-55' : qty > 0 ? 'cursor-pointer border-[#9B050B] bg-[#FFF5F5] shadow-[0_10px_24px_-14px_rgba(155,5,11,0.7)]' : 'cursor-pointer border-stone-200 bg-white hover:border-stone-900'}`}
                    >
                      <span className="text-base font-bold text-stone-900">{s.size}</span>
                      <span className="font-mono text-sm text-stone-600">{formatCurrency(s.price)}</span>
                      <span className={`mt-1 text-[11px] font-semibold ${out ? 'text-rose-600' : s.stock !== undefined && s.stock <= 5 ? 'text-amber-700' : 'text-stone-400'}`}>{out ? 'Sold out' : atMax ? 'All in ticket' : s.stock === undefined ? 'In stock' : `${s.stock - qty} left`}</span>
                      {qty > 0 && <span className="absolute right-2.5 top-2.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#9B050B] px-1.5 text-xs font-bold text-white">{qty}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="border-t border-stone-100 bg-white p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          <button onClick={onClose} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-stone-900 text-sm font-bold text-white hover:bg-stone-800 active:scale-[0.99] cursor-pointer">
            <Check className="h-4 w-4" /> Done
          </button>
        </div>
      </div>
    </div>
  );
}
