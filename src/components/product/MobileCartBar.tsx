'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatCurrency, getProductVariationPrice } from '@/lib/utils';

/** Phone: once this product is in the cart, one clear way to go on to checkout. */
export function MobileCartBar({ productId }: { productId: string }) {
  const { cart } = useCart();
  const items = cart.filter((i) => i.product?.id === productId);
  if (items.length === 0) return null;
  const qty = items.reduce((n, i) => n + i.quantity, 0);
  const total = items.reduce((n, i) => n + getProductVariationPrice(i.product, i.selectedColor, i.selectedSize) * i.quantity, 0);

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E6D9AE] bg-[#FFFDF8]/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_30px_-20px_rgba(43,33,18,0.45)] backdrop-blur lg:hidden">
      <Link
        href="/checkout"
        className="flex h-14 items-center justify-between rounded-full bg-[#2B2112] pl-6 pr-5 text-[#F4DE9A] active:scale-[0.99]"
      >
        <span className="text-[12px] font-semibold uppercase tracking-[0.18em]">Checkout · {qty} piece{qty > 1 ? 's' : ''}</span>
        <span className="flex items-center gap-2 font-serif text-[18px] font-semibold tabular-nums">
          {formatCurrency(total)} <ArrowRight className="h-4 w-4" />
        </span>
      </Link>
    </div>
  );
}
