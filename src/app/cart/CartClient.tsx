'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingBag, Plus, Minus, ArrowRight, Check, AlertCircle, Truck, MapPin } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatCurrency, getProductVariationImage, getProductVariationPrice, getProductVariationColorHex } from '@/lib/utils';

const eyebrow = 'text-[10px] font-semibold uppercase tracking-[0.28em] text-[#8A6510]';

export default function CartClient() {
  const {
    cart,
    removeFromCart,
    updateQuantity,
    clearCart,
    subtotal,
    appliedCoupon,
    applyPromoCode,
    removePromoCode,
    promoNotice,
    discountAmount,
    shippingFee,
    totalAmount,
    freeShippingThreshold,
    freeShippingProgress,
    quantityFreeDelivery,
    selectedZoneName
  } = useCart();

  const [showPromo, setShowPromo] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [promoMessage, setPromoMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCodeInput.trim() || isValidatingPromo) return;
    setIsValidatingPromo(true);
    setPromoMessage(null);
    const res = await applyPromoCode(promoCodeInput.trim());
    if (res.success) {
      setPromoMessage({ type: 'success', text: res.message });
      setPromoCodeInput('');
    } else {
      setPromoMessage({ type: 'error', text: res.message });
    }
    setIsValidatingPromo(false);
  };

  const pieces = cart.reduce((n, i) => n + i.quantity, 0);

  if (cart.length === 0) {
    return (
      <div className="bg-[#FBF6E9]">
        <div className="mx-auto max-w-xl px-4 py-20 text-center sm:py-28">
          <span className="mx-auto flex h-24 w-20 items-center justify-center rounded-t-[999px] border-2 border-[#C99A2E] bg-[#F3ECDA] text-[#8A6510]">
            <ShoppingBag className="h-8 w-8" strokeWidth={1.4} />
          </span>
          <h1 className="mt-6 font-serif text-[32px] font-semibold leading-tight text-[#2B2112] sm:text-[40px]">Your bag is empty</h1>
          <p className="mx-auto mt-3 max-w-sm text-[14px] leading-relaxed text-[#2B2112]/65">
            Pick a hijab you love and it will wait for you here.
          </p>
          <Link
            href="/shop"
            className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#2B2112] px-10 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016]"
          >
            Browse hijabs <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  // One line that says how close free delivery is.
  const hasThreshold = freeShippingThreshold > 0 && freeShippingThreshold < Infinity;
  const showFree = hasThreshold || !!quantityFreeDelivery;
  const unlocked = !!quantityFreeDelivery?.unlocked || freeShippingProgress >= 100;
  const progress = unlocked
    ? 100
    : quantityFreeDelivery && quantityFreeDelivery.requiredQty > 0
      ? Math.min(100, (quantityFreeDelivery.currentQty / quantityFreeDelivery.requiredQty) * 100)
      : freeShippingProgress;
  const freeText = unlocked
    ? 'You have free delivery'
    : quantityFreeDelivery
      ? `Add ${Math.max(1, quantityFreeDelivery.requiredQty - quantityFreeDelivery.currentQty)} more for free delivery`
      : `Add ${formatCurrency(freeShippingThreshold - subtotal)} more for free delivery`;

  return (
    <div className="bg-[#FBF6E9] font-sans text-[#2B2112]">
      <div className="mx-auto max-w-6xl px-4 pb-52 pt-8 sm:px-6 sm:pt-12 lg:px-8 lg:pb-16">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className={eyebrow}>Shopping bag</p>
            <h1 className="mt-2 font-serif text-[32px] font-semibold leading-none tracking-tight sm:text-[42px]">
              Your bag <span className="text-[#8A6510]">({pieces})</span>
            </h1>
          </div>
          <button onClick={clearCart} className="pb-1 text-[12px] text-[#2B2112]/55 underline underline-offset-4 hover:text-[#8A6510]">
            Clear all
          </button>
        </div>

        {showFree && (
          <div className="mt-6 rounded-2xl border border-[#E6D9AE] bg-white px-4 py-3.5 sm:px-5">
            <p className="flex items-center gap-2 text-[13px] font-medium">
              <Truck className="h-4 w-4 shrink-0 text-[#8A6510]" />
              {freeText}
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#F3ECDA]">
              <div className="h-full rounded-full bg-gradient-to-r from-[#C99A2E] to-[#E0B04A] transition-all duration-700" style={{ width: `${progress}%` }} />
            </div>
            {shippingFee > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#2B2112]/55">
                <MapPin className="h-3 w-3 shrink-0 text-[#8A6510]" />
                {selectedZoneName}: {formatCurrency(shippingFee)}. Final delivery charge is set at checkout.
              </p>
            )}
          </div>
        )}

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Items */}
          <ul className="divide-y divide-[#EFE6CC] rounded-[20px] border border-[#E6D9AE] bg-white px-4 sm:px-6 lg:col-span-7">
            {cart.map((item) => {
              const key = `${item.product?.id}-${item.selectedColor}-${item.selectedSize}`;
              const image = getProductVariationImage(item.product, item.selectedColor);
              const unit = getProductVariationPrice(item.product, item.selectedColor, item.selectedSize);
              const hex = item.selectedColor ? getProductVariationColorHex(item.product, item.selectedColor) : null;
              const id = item.product?.id || '';
              return (
                <li key={key} className="flex gap-4 py-5">
                  <Link
                    href={`/product/${item.product?.slug || ''}`}
                    className="relative h-[104px] w-[88px] shrink-0 overflow-hidden rounded-xl border border-[#E6D9AE] bg-[#FBF6E9] ring-1 ring-inset ring-[#E0B04A]/30 sm:h-[124px] sm:w-[104px]"
                  >
                    <Image src={image} alt={item.product?.name || 'Product'} fill sizes="104px" className="object-cover" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <Link href={`/product/${item.product?.slug || ''}`} className="line-clamp-2 font-serif text-[16px] font-semibold leading-snug hover:text-[#8A6510] sm:text-[18px]">
                        {item.product?.name}
                      </Link>
                      <p className="shrink-0 font-serif text-[17px] font-semibold text-[#8A6510] sm:text-[19px]">{formatCurrency(unit * item.quantity)}</p>
                    </div>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#2B2112]/60">
                      {item.selectedColor && (
                        <span className="inline-flex items-center gap-1.5">
                          {hex && <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: hex }} />}
                          {item.selectedColor}
                        </span>
                      )}
                      {item.selectedSize && !/free/i.test(item.selectedSize) && <span>{item.selectedSize}</span>}
                      {item.quantity > 1 && <span>{formatCurrency(unit)} each</span>}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateQuantity(id, item.selectedColor, item.selectedSize, item.quantity - 1)}
                          aria-label="One less"
                          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2B2112]/25 transition-colors hover:border-[#2B2112] active:scale-90"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-9 text-center font-serif text-[18px] tabular-nums">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(id, item.selectedColor, item.selectedSize, item.quantity + 1)}
                          aria-label="One more"
                          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] active:scale-90"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <button
                        onClick={() => removeFromCart(id, item.selectedColor, item.selectedSize)}
                        className="py-2 text-[12px] text-[#2B2112]/55 underline underline-offset-4 hover:text-[#8A6510]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Summary */}
          <aside className="rounded-[20px] border border-[#E6D9AE] bg-white p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
            <h2 className="font-serif text-[22px] font-semibold">Order summary</h2>

            <div className="mt-4">
              {appliedCoupon ? (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FBF3DF] px-4 py-3 text-[13px]">
                  <span className="flex items-center gap-2 font-medium">
                    <Check className="h-4 w-4 text-emerald-600" />
                    {appliedCoupon.code} · saved {formatCurrency(discountAmount)}
                  </span>
                  <button onClick={removePromoCode} className="text-[12px] underline underline-offset-4 hover:text-[#8A6510]">Remove</button>
                </div>
              ) : showPromo ? (
                <form onSubmit={handleApplyPromo} className="flex gap-2">
                  <input
                    type="text"
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value)}
                    placeholder="Promo code"
                    aria-label="Promo code"
                    className="h-11 min-w-0 flex-1 rounded-full border border-[#E0B04A]/60 bg-[#FFFDF8] px-4 text-[13px] uppercase focus:border-[#C99A2E] focus:outline-none focus:ring-4 focus:ring-[#E0B04A]/20"
                  />
                  <button
                    type="submit"
                    disabled={isValidatingPromo || !promoCodeInput.trim()}
                    className="h-11 shrink-0 rounded-full border border-[#2B2112] px-5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors hover:bg-[#2B2112] hover:text-[#F4DE9A] disabled:opacity-40"
                  >
                    {isValidatingPromo ? '…' : 'Apply'}
                  </button>
                </form>
              ) : (
                <button onClick={() => setShowPromo(true)} className="text-[13px] text-[#8A6510] underline underline-offset-4">
                  Have a promo code?
                </button>
              )}
              {promoMessage && (
                <p className={`mt-2 flex items-center gap-1.5 text-[12px] ${promoMessage.type === 'success' ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {promoMessage.type === 'success' ? <Check className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                  {promoMessage.text}
                </p>
              )}
              {promoNotice && <p className="mt-2 text-[12px] text-[#8A6510]">{promoNotice}</p>}
            </div>

            <dl className="mt-5 space-y-3 border-t border-[#EFE6CC] pt-5 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-[#2B2112]/60">Subtotal</dt>
                <dd className="font-medium">{formatCurrency(subtotal)}</dd>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount</dt>
                  <dd className="font-medium">-{formatCurrency(discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#2B2112]/60">Delivery</dt>
                <dd className="font-medium">{shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#E0B04A]/50 pt-4">
                <dt className="font-serif text-[18px] font-semibold">Total</dt>
                <dd className="font-serif text-[28px] font-semibold text-[#8A6510]">{formatCurrency(totalAmount)}</dd>
              </div>
            </dl>

            <Link
              href="/checkout"
              className="mt-6 hidden h-14 items-center justify-center gap-2 rounded-full bg-[#2B2112] text-[12px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] lg:flex"
            >
              Checkout <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="mt-4 text-center text-[12px] leading-relaxed text-[#2B2112]/55">
              Cash on delivery. No account needed.
            </p>
            <Link href="/shop" className="mt-3 block text-center text-[12px] text-[#8A6510] underline underline-offset-4">
              Continue shopping
            </Link>
          </aside>
        </div>
      </div>

      {/* Phone: total + one button, always in reach */}
      <div className="fixed inset-x-0 bottom-[71px] z-40 border-t border-[#E6D9AE] bg-[#FFFDF8]/95 shadow-[0_-12px_30px_-20px_rgba(43,33,18,0.45)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-4 px-4 py-3">
          <div className="shrink-0 leading-none">
            <span className="block font-serif text-[22px] font-semibold tabular-nums">{formatCurrency(totalAmount)}</span>
            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6510]">
              {pieces} piece{pieces > 1 ? 's' : ''}
            </span>
          </div>
          <Link
            href="/checkout"
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#2B2112] text-[12px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] active:scale-[0.98]"
          >
            Checkout <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
