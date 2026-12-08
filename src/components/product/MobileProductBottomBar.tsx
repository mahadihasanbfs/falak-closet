'use client';

import React, { useEffect, useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { Product, ProductColor } from '@/data/products';
import { formatCurrency } from '@/lib/utils';
import type { ProductSelection } from './useProductSelection';
import { SelectionSummary, VariantPicker } from './VariantPicker';

interface MobileProductBottomBarProps {
  product: Product;
  colorsList: ProductColor[];
  focusColor: string;
  onFocusColor: (colorName: string) => void;
  selection: ProductSelection;
  activeImage: string;
  onAddToCart: () => void;
  onBuyNow: () => void;
}

/**
 * Mobile: a quiet bar with the live total and one button. The sheet it opens
 * holds the same minimal picker and order review.
 */
export function MobileProductBottomBar({ product, colorsList, focusColor, onFocusColor, selection, onAddToCart, onBuyNow }: MobileProductBottomBarProps) {
  const [open, setOpen] = useState(false);
  const empty = selection.totalQty === 0;
  const { totalQty, nextTier } = selection;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const run = (fn: () => void) => {
    if (empty) {
      setOpen(true);
      return;
    }
    setOpen(false);
    fn();
  };

  return (
    <>
      {/* ── Sheet ── */}
      {open && (
        <div className="fixed inset-0 z-[1000] flex items-end bg-stone-900/50 animate-fade-in lg:hidden" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Choose options" className="flex max-h-[94dvh] w-full flex-col rounded-t-3xl bg-white animate-in slide-in-from-bottom duration-300">
            <div className="flex items-center justify-between px-5 pb-3 pt-5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-stone-500">Choose options</p>
                <h3 className="mt-1 truncate font-serif text-xl text-stone-900">{product.name}</h3>
              </div>
              <button onClick={() => setOpen(false)} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 cursor-pointer" aria-label="Close">
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 space-y-10 overflow-y-auto px-5 pb-6 pt-2">
              <VariantPicker colors={colorsList} focusColor={focusColor} onFocusColor={onFocusColor} selection={selection} compact />
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-stone-500">Your order</p>
                  {!empty && (
                    <button type="button" onClick={selection.clear} className="text-xs text-stone-400 underline underline-offset-2 cursor-pointer">
                      Clear all
                    </button>
                  )}
                </div>
                <div className="mt-3">
                  <SelectionSummary selection={selection} onFocus={onFocusColor} />
                </div>
              </div>
            </div>

            <div className="border-t border-stone-200 bg-white px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3">
              <div className="mb-2.5 flex items-baseline justify-between">
                <span className="text-sm text-stone-500">{empty ? 'Nothing chosen yet' : `${totalQty} piece${totalQty > 1 ? 's' : ''}`}</span>
                <span className="font-serif text-xl tabular-nums text-stone-900">{empty ? '' : formatCurrency(selection.total)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => run(onAddToCart)} disabled={empty} className="flex h-14 items-center justify-center gap-2 rounded-full border-2 border-stone-900 text-[15px] font-semibold text-stone-900 active:scale-[0.98] disabled:border-stone-200 disabled:text-stone-300 cursor-pointer">
                  <ShoppingBag className="h-5 w-5" strokeWidth={1.75} /> Add to cart
                </button>
                <button type="button" onClick={() => run(onBuyNow)} disabled={empty} className="h-14 rounded-full bg-[#A80C14] text-[15px] font-semibold text-white active:scale-[0.98] disabled:bg-stone-200 disabled:text-stone-400 cursor-pointer">
                  Buy now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Bar ── */}
      <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-0 right-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur lg:hidden">
        {!empty && nextTier && (
          <p className="border-b border-stone-100 px-4 py-1.5 text-center text-[11px] text-stone-600">
            Add {nextTier.minQuantity - totalQty} more, save <span className="font-semibold text-[#A80C14]">{formatCurrency(nextTier.discountAmount)}</span>
          </p>
        )}
        <div className="flex items-center gap-3 px-4 py-3">
          <button type="button" onClick={() => setOpen(true)} aria-label="Edit your selection" className="min-w-0 flex-1 text-left cursor-pointer">
            {empty ? (
              <>
                <span className="block text-[11px] uppercase tracking-[0.14em] text-stone-500">Select</span>
                <span className="block text-sm font-medium text-stone-900 underline underline-offset-4">Color &amp; size</span>
              </>
            ) : (
              <>
                <span className="block text-[11px] uppercase tracking-[0.14em] text-stone-500">
                  {totalQty} piece{totalQty > 1 ? 's' : ''} · <span className="underline underline-offset-2">Edit</span>
                </span>
                <span className="block font-serif text-xl leading-tight tabular-nums text-stone-900">{formatCurrency(selection.total)}</span>
              </>
            )}
          </button>
          <button type="button" onClick={() => run(onAddToCart)} className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-stone-900 px-4 text-sm font-semibold text-stone-900 active:scale-95 cursor-pointer">
            <ShoppingBag className="h-4 w-4" strokeWidth={1.75} /> Add
          </button>
          <button type="button" onClick={() => run(onBuyNow)} className="h-12 shrink-0 rounded-full bg-[#A80C14] px-6 text-sm font-semibold text-white active:scale-95 cursor-pointer">
            Buy now
          </button>
        </div>
      </div>
    </>
  );
}
