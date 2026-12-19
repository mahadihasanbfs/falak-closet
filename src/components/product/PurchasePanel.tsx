'use client';

import { SmartImage } from '@/components/ui/SmartImage';
import React from 'react';
import Link from 'next/link';
import { ArrowRight, Heart, Minus, Plus, Share2, Trash2 } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatCurrency, getProductVariationImage, getProductVariationPrice, getProductVariationColorHex } from '@/lib/utils';
import type { Product } from '@/data/products';

/**
 * Shows only THIS product's pieces from the cart. Customers add colours with
 * "Add to cart" in Available Options, then go straight to checkout from here.
 */
export function PurchasePanel({
  product,
  isWishlisted,
  onToggleWishlist,
  onShare
}: {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: () => void;
  onShare: () => void;
}) {
  const { cart, updateQuantity, removeFromCart } = useCart();
  const items = cart.filter((i) => i.product?.id === product.id);
  const qty = items.reduce((n, i) => n + i.quantity, 0);
  const subtotal = items.reduce(
    (n, i) => n + getProductVariationPrice(i.product, i.selectedColor, i.selectedSize) * i.quantity,
    0
  );

  return (
    <section id="purchase-panel" aria-label="Your selection" className="mx-auto my-8 w-full max-w-7xl scroll-mt-24 border-t border-stone-200/80 pt-8 lg:my-10 lg:pt-10">
      <div className="mb-5 flex items-baseline justify-between">
        <h3 className="font-serif text-[22px] lg:text-[24px] font-semibold text-[#2B2112]">
          Your cart{qty > 0 && <span className="text-[#8A6510]"> · {qty}</span>}
        </h3>
        <div className="flex items-center gap-5 text-sm text-[#2B2112]/55">
          <button type="button" onClick={onToggleWishlist} className={`flex items-center gap-2 cursor-pointer ${isWishlisted ? 'text-[#8A6510]' : 'hover:text-[#2B2112]'}`}>
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#8A6510]' : ''}`} strokeWidth={1.5} />
            {isWishlisted ? 'Saved' : 'Save'}
          </button>
          <button type="button" onClick={onShare} className="flex items-center gap-2 hover:text-[#2B2112] cursor-pointer">
            <Share2 className="h-4 w-4" strokeWidth={1.5} /> Share
          </button>
        </div>
      </div>

      <div>
        {items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#E0B04A]/60 px-6 py-10 text-center text-[14px] text-[#2B2112]/60">
            Tap “Add to cart” on a colour above. It will show up here.
          </p>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
            <ul className="lg:col-span-8 divide-y divide-[#EFE6CC] border-y border-[#EFE6CC]">
              {items.map((item) => {
                const image = getProductVariationImage(item.product, item.selectedColor);
                const unit = getProductVariationPrice(item.product, item.selectedColor, item.selectedSize);
                const hex = getProductVariationColorHex(item.product, item.selectedColor);
                const showSize = (item.product.sizes?.length ?? 0) > 1;
                return (
                  <li key={`${item.selectedColor}-${item.selectedSize}`} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 py-4 lg:grid-cols-[64px_minmax(0,1fr)_112px_80px_32px] lg:gap-x-5">
                    <div className="relative h-16 w-16 overflow-hidden rounded-xl border border-[#E6D9AE] bg-[#FBF6E9] ring-1 ring-inset ring-[#E0B04A]/30">
                      {image && <SmartImage src={image} alt={item.selectedColor} width={64} height={64} className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-serif text-[17px] font-semibold leading-tight text-[#2B2112]">
                        <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: hex || undefined }} />
                        <span className="truncate">{item.selectedColor}</span>
                      </p>
                      <p className="mt-1 truncate text-[12px] text-[#2B2112]/55">
                        {showSize ? `${item.selectedSize} · ` : ''}
                        {formatCurrency(unit)} each
                      </p>
                    </div>
                    <div className="col-start-2 row-start-2 flex h-10 w-28 items-center justify-between rounded-full border border-[#E0B04A]/50 bg-white px-1 lg:col-auto lg:row-auto lg:w-auto">
                      <button
                        type="button"
                        onClick={() => item.quantity > 1 && updateQuantity(product.id, item.selectedColor, item.selectedSize, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        aria-label="One less"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#2B2112] transition-colors hover:bg-[#FBF3DF] disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-serif text-[16px] tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, item.selectedColor, item.selectedSize, item.quantity + 1)}
                        aria-label="One more"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="col-start-3 row-start-2 text-right font-serif text-[16px] lg:col-auto lg:row-auto lg:text-[18px] font-semibold tabular-nums text-[#8A6510]">{formatCurrency(unit * item.quantity)}</p>
                    <button
                      type="button"
                      onClick={() => removeFromCart(product.id, item.selectedColor, item.selectedSize)}
                      aria-label={`Remove ${item.selectedColor}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#2B2112]/40 transition-colors hover:bg-[#FBF3DF] hover:text-[#8A6510] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="lg:col-span-4 rounded-2xl border border-[#E0B04A]/50 bg-[#FFFDF8] p-6">
              <div className="flex items-baseline justify-between">
                <span className="text-[14px] text-[#2B2112]/65">Subtotal · {qty} piece{qty > 1 ? 's' : ''}</span>
                <span className="font-serif text-[26px] font-semibold tabular-nums text-[#8A6510]">{formatCurrency(subtotal)}</span>
              </div>
              <p className="mt-1 text-[12px] text-[#2B2112]/50">Combo offers and delivery are added at checkout.</p>
              <Link
                id="desktop-buy-now"
                href="/checkout"
                className="mt-5 flex h-13 items-center justify-center gap-2 rounded-full bg-[#2B2112] py-4 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] active:scale-[0.99]"
              >
                Go to checkout <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="mt-3 text-center text-[12px] text-[#2B2112]/50">Cash on delivery</p>
            </div>
          </div>
        )}
      </div>

    </section>
  );
}
