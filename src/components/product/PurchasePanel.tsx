'use client';

import React from 'react';
import { Heart, Share2, ShoppingBag } from 'lucide-react';
import type { ProductColor } from '@/data/products';
import { formatCurrency } from '@/lib/utils';
import type { ProductSelection } from './useProductSelection';
import { SelectionSummary, StepHeading, VariantPicker } from './VariantPicker';

/**
 * Simple flow: 1 choose a color · 2 choose sizes and how many · 3 add to cart or buy now.
 * Checkout stays a separate page, so every order is tracked in one place.
 */
export function PurchasePanel({
  colors,
  focusColor,
  onFocusColor,
  selection,
  onAddToCart,
  onBuyNow,
  isWishlisted,
  onToggleWishlist,
  onShare
}: {
  colors: ProductColor[];
  focusColor: string;
  onFocusColor: (name: string) => void;
  selection: ProductSelection;
  onAddToCart: () => void;
  onBuyNow: () => void;
  isWishlisted: boolean;
  onToggleWishlist: () => void;
  onShare: () => void;
}) {
  const empty = selection.totalQty === 0;
  const last = colors.length > 1 ? 3 : 2;

  return (
    <section id="purchase-panel" aria-label="How to order" className="my-10 scroll-mt-24 border-t border-stone-200 pt-10 sm:my-14 sm:pt-14">
      <div className="mb-10 max-w-xl">
        <h2 className="font-serif text-3xl leading-tight text-stone-900 sm:text-4xl">Order in {last} easy steps</h2>
        <p className="mt-3 text-base leading-relaxed text-stone-600">
          Choose what you like{colors.length > 1 ? ' — mix colors and sizes if you want' : ''}, then add to cart or buy now. <strong className="font-semibold text-stone-900">Pay when it arrives.</strong>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-20">
        <div className="lg:col-span-6">
          <VariantPicker colors={colors} focusColor={focusColor} onFocusColor={onFocusColor} selection={selection} />
        </div>

        <div className="lg:col-span-6">
          <div className="space-y-6 lg:sticky lg:top-24">
            <StepHeading n={last} title="Your order" />
            <SelectionSummary selection={selection} onFocus={onFocusColor} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                id="desktop-add-to-cart"
                type="button"
                onClick={onAddToCart}
                disabled={empty}
                className="flex h-14 items-center justify-center gap-2 rounded-full border-2 border-stone-900 text-base font-semibold text-stone-900 transition-colors hover:bg-stone-900 hover:text-white active:scale-[0.99] disabled:cursor-not-allowed disabled:border-stone-200 disabled:text-stone-300 disabled:hover:bg-transparent cursor-pointer"
              >
                <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
                {empty ? 'Add to cart' : `Add ${selection.totalQty} to cart`}
              </button>
              <button
                id="desktop-buy-now"
                type="button"
                onClick={onBuyNow}
                disabled={empty}
                className="flex h-14 items-center justify-center rounded-full bg-[#A80C14] text-base font-semibold text-white transition-colors hover:bg-[#8C0A10] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 cursor-pointer"
              >
                {empty ? 'Buy now' : `Buy now — ${formatCurrency(selection.total)}`}
              </button>
            </div>
            {empty && <p className="text-sm text-stone-500">Choose a size first — use the + button in step {colors.length > 1 ? 2 : 1}.</p>}

            <div className="flex items-center justify-between border-t border-stone-200 pt-4 text-sm text-stone-500">
              <button type="button" onClick={onToggleWishlist} className={`flex h-11 items-center gap-2 cursor-pointer ${isWishlisted ? 'text-[#A80C14]' : 'hover:text-stone-900'}`}>
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#A80C14]' : ''}`} strokeWidth={1.5} />
                {isWishlisted ? 'Saved for later' : 'Save for later'}
              </button>
              <button type="button" onClick={onShare} className="flex h-11 items-center gap-2 hover:text-stone-900 cursor-pointer">
                <Share2 className="h-4 w-4" strokeWidth={1.5} /> Share
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
