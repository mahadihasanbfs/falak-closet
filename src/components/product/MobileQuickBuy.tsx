'use client';

import React from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import type { ProductColor } from '@/data/products';
import { formatCurrency } from '@/lib/utils';
import type { ProductSelection } from './useProductSelection';

/**
 * Phone: the whole purchase on one screen, right under the price.
 * Colour → (size) → how many → Buy now. No sheet needed for the common case;
 * the bottom bar's "Edit" still opens the full picker for mixing colours/sizes.
 */
export function MobileQuickBuy({
  colors,
  focusColor,
  onFocusColor,
  selection,
  onAddToCart,
  onBuyNow
}: {
  colors: ProductColor[];
  focusColor: string;
  onFocusColor: (name: string) => void;
  selection: ProductSelection;
  onAddToCart: () => void;
  onBuyNow: () => void;
}) {
  const soldOut = selection.allSoldOut;
  if (soldOut) return null;

  const sizes = selection.sizesFor(focusColor);
  const open = (c: string) => selection.sizesFor(c).filter((s) => (selection.stockOf(c, s) ?? 1) > 0);
  const oneSize = sizes.length === 1 && /free/i.test(String(sizes[0]));
  const single = selection.lines.length === 1 ? selection.lines[0] : null;
  const mixed = selection.lines.length > 1;
  const qty = mixed ? selection.totalQty : single?.qty ?? 0;
  const activeSize = single && single.color.toLowerCase() === focusColor.toLowerCase() ? single.size : null;

  // Move the current choice to another colour/size, keeping the quantity.
  const pick = (color: string, size?: string) => {
    onFocusColor(color);
    const s = size ?? (open(color).length === 1 ? open(color)[0] : undefined);
    const keep = Math.max(1, mixed ? 1 : qty);
    if (!s) {
      if (!mixed) selection.clear();
      return;
    }
    if (!mixed) selection.clear();
    selection.setQty(color, s, keep);
  };

  const setQty = (n: number) => {
    if (single) selection.setQty(single.color, single.size, n);
  };
  const atMax = single ? single.stock !== undefined && single.qty >= single.stock : false;

  return (
    <div className="space-y-4 border-t border-[#EFE6CC] pt-4">
      {colors.length > 1 && (
        <div>
          <p className="text-[13px] text-[#2B2112]/60">
            Colour: <strong className="font-semibold text-[#2B2112]">{focusColor}</strong>
          </p>
          <div role="group" aria-label="Choose colour" className="no-scrollbar -mx-4 mt-2.5 flex gap-2.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-1 lg:py-1">
            {colors.map((c) => {
              const active = c.name.toLowerCase() === focusColor.toLowerCase();
              const out = selection.sizesFor(c.name).every((s) => (selection.stockOf(c.name, s) ?? 1) <= 0);
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => pick(c.name)}
                  aria-pressed={active}
                  aria-label={`${c.name}${out ? ' (sold out)' : ''}`}
                  className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-[3px] transition-all ${
                    active ? 'ring-2 ring-[#2B2112] ring-offset-2' : 'ring-1 ring-[#E0B04A]/50'
                  } ${out ? 'opacity-40' : ''}`}
                >
                  <span className="block h-full w-full rounded-full border border-black/10" style={{ backgroundColor: c.hex || '#E5E7EB' }} />
                  {out && <span className="absolute inset-x-1 top-1/2 h-px rotate-45 bg-[#2B2112]/70" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!oneSize && sizes.length > 0 && (
        <div>
          <p className="text-[13px] text-[#2B2112]/60">
            Size{activeSize ? <>: <strong className="font-semibold text-[#2B2112]">{activeSize}</strong></> : null}
          </p>
          <div role="group" aria-label="Choose size" className="mt-2.5 flex flex-wrap gap-2">
            {sizes.map((s) => {
              const out = (selection.stockOf(focusColor, s) ?? 1) <= 0;
              const on = activeSize === s;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={out}
                  onClick={() => pick(focusColor, s)}
                  aria-pressed={on}
                  className={`h-11 rounded-full border px-4 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:line-through disabled:opacity-40 ${
                    on ? 'border-[#2B2112] bg-[#2B2112] text-[#F4DE9A]' : 'border-[#E0B04A]/60 bg-white text-[#2B2112]'
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mixed ? (
        <p className="rounded-xl bg-[#FBF3DF] px-4 py-3 text-[13px] text-[#2B2112]/80">
          {selection.totalQty} pieces in {selection.lines.length} options. Tap <strong>Edit</strong> below to change.
        </p>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <p className="text-[13px] text-[#2B2112]/60">How many?</p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setQty(qty - 1)}
              disabled={!single || qty <= 1}
              aria-label="One less"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#2B2112]/25 text-[#2B2112] active:scale-90 disabled:opacity-30"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-10 text-center font-serif text-[20px] tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty(qty + 1)}
              disabled={!single || atMax}
              aria-label="One more"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A] active:scale-90 disabled:opacity-30"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-[auto_1fr] gap-2.5">
        <button
          type="button"
          onClick={onAddToCart}
          disabled={selection.totalQty === 0}
          aria-label="Add to cart"
          className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-2 border-[#2B2112] text-[#2B2112] active:scale-95 disabled:opacity-30"
        >
          <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={onBuyNow}
          disabled={selection.totalQty === 0}
          className="h-[52px] rounded-full bg-[#2B2112] text-[12px] font-semibold uppercase tracking-[0.18em] text-[#F4DE9A] active:scale-[0.98] disabled:bg-[#E7E1D2] disabled:text-[#2B2112]/40"
        >
          {selection.totalQty === 0 ? 'Choose an option' : `Buy now · ${formatCurrency(selection.total)}`}
        </button>
      </div>
      <p className="text-center text-[12px] text-[#2B2112]/55">Cash on delivery. Pay when it arrives.</p>
      <button
        type="button"
        onClick={() => document.getElementById('purchase-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        className="hidden w-full text-center text-[12px] text-[#8A6510] underline underline-offset-4 lg:block"
      >
        Want several colours? Build your bag below
      </button>
    </div>
  );
}
