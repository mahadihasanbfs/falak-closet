'use client';

import { SmartImage } from '@/components/ui/SmartImage';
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
export function MobileProductBottomBar({ product, colorsList, focusColor, onFocusColor, selection, activeImage, onAddToCart, onBuyNow }: MobileProductBottomBarProps) {
  const [open, setOpen] = useState(false);
  const empty = selection.totalQty === 0;
  const soldOut = selection.allSoldOut;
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
            <div className="flex items-center gap-3 border-b border-[#EFE6CC] px-5 pb-4 pt-5">
              {activeImage && <SmartImage src={activeImage} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl border border-[#E6D9AE] object-cover" />}
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 font-serif text-[17px] font-semibold leading-snug text-[#2B2112]">{product.name}</h3>
                <p className="mt-0.5 text-[13px] text-[#8A6510]">{formatCurrency(product.price)}</p>
              </div>
              <button onClick={() => setOpen(false)} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#2B2112]/60 hover:bg-[#FBF3DF] cursor-pointer" aria-label="Close">
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 space-y-7 overflow-y-auto px-5 pb-6 pt-5">
              <VariantPicker colors={colorsList} focusColor={focusColor} onFocusColor={onFocusColor} selection={selection} compact />
              {selection.lines.length > 1 && <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-[13px] text-[#2B2112]/60">Your order</p>
                  {!empty && (
                    <button type="button" onClick={selection.clear} className="text-xs text-stone-400 underline underline-offset-2 cursor-pointer">
                      Clear all
                    </button>
                  )}
                </div>
                <div className="mt-3">
                  <SelectionSummary selection={selection} onFocus={onFocusColor} hideTotals />
                </div>
              </div>}
            </div>

            <div className="border-t border-[#E6D9AE] bg-[#FFFDF8] px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3">
              {!empty && nextTier && (
                <p className="mb-2.5 rounded-lg bg-[#FBF3DF] px-3 py-1.5 text-center text-[12px] text-[#2B2112]/75">
                  Add <strong className="font-semibold">{nextTier.minQuantity - totalQty} more</strong> and save{' '}
                  <strong className="font-semibold text-[#8A6510]">{formatCurrency(nextTier.discountAmount)}</strong>
                </p>
              )}
              <div className="mb-3 flex items-baseline justify-between">
                <span className="text-[13px] text-[#2B2112]/60">{empty ? 'Nothing chosen yet' : `${totalQty} piece${totalQty > 1 ? 's' : ''}`}</span>
                <span className="font-serif text-[22px] font-semibold tabular-nums text-[#2B2112]">{empty ? '' : formatCurrency(selection.total)}</span>
              </div>
              <div className="flex gap-2.5">
                <button type="button" onClick={() => run(onAddToCart)} disabled={empty} aria-label="Add to cart" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B2112] text-[#2B2112] active:scale-90 disabled:opacity-30 cursor-pointer">
                  <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
                </button>
                <button type="button" onClick={() => run(onBuyNow)} disabled={empty} className="h-[52px] flex-1 rounded-full bg-[#2B2112] text-[12px] font-semibold uppercase tracking-[0.18em] text-[#F4DE9A] active:scale-[0.98] disabled:bg-[#E7E1D2] disabled:text-[#2B2112]/40 cursor-pointer">
                  Buy now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Bar ── */}
      <div hidden={open} className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E6D9AE] bg-[#FFFDF8]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_30px_-20px_rgba(43,33,18,0.45)] backdrop-blur lg:hidden">
        {!empty && nextTier && (
          <p className="bg-[#FBF3DF] px-4 py-1.5 text-center text-[11px] text-[#2B2112]/75">
            Add <strong className="font-semibold">{nextTier.minQuantity - totalQty} more</strong> and save{' '}
            <strong className="font-semibold text-[#8A6510]">{formatCurrency(nextTier.discountAmount)}</strong>
          </p>
        )}
        <div className="flex items-center gap-3 px-4 pb-3 pt-2.5">
          {soldOut ? (
            <span role="alert" className="flex h-12 flex-1 items-center justify-center rounded-full bg-stone-200 text-sm font-semibold text-[#8A6510]">
              Out of stock
            </span>
          ) : (
            <>
              <button type="button" onClick={() => setOpen(true)} aria-label="Edit your selection" className="min-w-0 shrink-0 text-left leading-none">
                {empty ? (
                  <>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6510]">Select</span>
                    <span className="mt-1 block text-[14px] font-medium text-[#2B2112] underline decoration-[#C99A2E] underline-offset-4">Colour &amp; size</span>
                  </>
                ) : (
                  <>
                    <span className="block font-serif text-[22px] font-semibold tabular-nums text-[#2B2112]">{formatCurrency(selection.total)}</span>
                    <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6510]">
                      {totalQty} piece{totalQty > 1 ? 's' : ''} · Edit
                    </span>
                  </>
                )}
              </button>
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => run(onAddToCart)}
                  aria-label="Add to cart"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B2112] text-[#2B2112] transition-transform active:scale-90"
                >
                  <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => run(onBuyNow)}
                  className="h-12 min-w-0 flex-1 rounded-full bg-[#2B2112] text-[12px] font-semibold uppercase tracking-[0.18em] text-[#F4DE9A] transition-transform active:scale-[0.97]"
                >
                  Buy now
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
