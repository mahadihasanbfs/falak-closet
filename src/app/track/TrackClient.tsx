'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Search,
  Truck,
  CheckCircle2,
  Clock,
  PackageCheck,
  MapPin,
  Printer,
  ShoppingBag,
  SearchX,
  ChevronRight,
} from 'lucide-react';
import { useCart, OrderRecord } from '@/context/CartContext';
import { formatCurrency, getProductVariationImage, getProductVariationColorHex } from '@/lib/utils';
import { ReceiptModal } from '@/components/receipt/ReceiptModal';

// Safe Image Component for products in order preview
function SafeImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [imgSrc, setImgSrc] = useState(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImgSrc(src);
    setHasError(false);
  }, [src]);

  if (hasError || !imgSrc) {
    return (
      <div className="w-full h-full bg-stone-100 flex flex-col items-center justify-center p-1 text-center text-[#2B2112]">
        <ShoppingBag className="w-4 h-4 text-[#8A6510]" />
        <span className="text-[8px] font-bold mt-0.5 font-mono line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      sizes="60px"
      className={className}
      onError={() => setHasError(true)}
    />
  );
}

function TrackContent() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get('id') || '';
  const phoneParam = searchParams.get('phone') || '';

  const { getOrderById, getOrdersByPhone, orders } = useCart();

  const [inputQuery, setInputQuery] = useState(idParam || phoneParam || '');
  const [activeOrder, setActiveOrder] = useState<OrderRecord | undefined>(undefined);
  const [searched, setSearched] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    const qId = (idParam || phoneParam || '').trim();

    if (qId) {
      const found = getOrderById(qId);

      if (found) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setActiveOrder(found);
        setSearched(true);
      } else {
        // Fetch from API strictly by Order ID / Tracking Number
        fetch(`/api/orders?query=${encodeURIComponent(qId)}`)
          .then((res) => res.json())
          .then((data) => {
            if (data.success && Array.isArray(data.orders) && data.orders.length > 0) {
              setActiveOrder(data.orders[0]);
            } else {
              setActiveOrder(undefined);
            }
            setSearched(true);
          })
          .catch(() => {
            setActiveOrder(undefined);
            setSearched(true);
          });
      }
    } else {
      setActiveOrder(undefined);
      setSearched(false);
    }
  }, [idParam, phoneParam, orders, getOrderById]);

  const [isSearchingApi, setIsSearchingApi] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = inputQuery.trim();
    if (!query) {
      setActiveOrder(undefined);
      setSearched(false);
      return;
    }

    const localFound = getOrderById(query);

    if (localFound) {
      setActiveOrder(localFound);
      setSearched(true);
      return;
    }

    // Remote search via API strictly by Order ID / Tracking Number
    setIsSearchingApi(true);
    try {
      const res = await fetch(`/api/orders?query=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.orders) && data.orders.length > 0) {
        setActiveOrder(data.orders[0]);
      } else {
        setActiveOrder(undefined);
      }
    } catch {
      setActiveOrder(undefined);
    } finally {
      setIsSearchingApi(false);
      setSearched(true);
    }
  };

  const handlePrintInvoice = () => {
    setShowReceipt(true);
  };

  const statusSteps = [
    { title: 'Pending', desc: 'Received & logged', icon: PackageCheck },
    { title: 'Confirmed', desc: 'Order confirmed', icon: CheckCircle2 },
    { title: 'Processing', desc: 'Packaging & fulfillment', icon: Clock },
    { title: 'Shipped', desc: 'Dispatched via courier', icon: Truck },
    { title: 'Out for Delivery', desc: 'Courier rider on the way', icon: MapPin },
    { title: 'Delivered', desc: 'Received at doorstep', icon: CheckCircle2 },
    { title: 'Completed', desc: 'Order completed', icon: CheckCircle2 },
  ];

  const getStepIndex = (status: OrderRecord['status']) => {
    switch (status) {
      case 'Confirmed':
        return 1;
      case 'Processing':
      case 'Packed':
      case 'Ready for Shipment':
      case 'On Hold':
      case 'Quality Checked':
        return 2;
      case 'Shipped':
        return 3;
      case 'Out for Delivery':
        return 4;
      case 'Delivered':
        return 5;
      case 'Completed':
        return 6;
      default:
        return 0;
    }
  };

  const currentStep = activeOrder ? getStepIndex(activeOrder.status) : 0;
  const offTrack = activeOrder
    ? [
        'Cancelled',
        'Payment Failed',
        'Failed Delivery',
        'Failed',
        'Returned',
        'Refunded',
        'Return Requested',
        'Refund Processing',
      ].includes(activeOrder.status)
    : false;

  const eyebrow = 'text-[10px] font-semibold uppercase tracking-[0.28em] text-[#8A6510]';
  const card = 'rounded-[20px] border border-[#E6D9AE] bg-white';
  const money = (n: number) => formatCurrency(n);

  const goldRule = (
    <div className="mx-auto flex max-w-[220px] items-center gap-3" aria-hidden>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C99A2E]/60" />
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#C99A2E]" fill="currentColor">
        <path d="m12 1 2.6 6.4L21 4.5l-2.9 6.4L24 12l-5.9 1.1 2.9 6.4-6.4-2.9L12 23l-2.6-6.4L3 19.5l2.9-6.4L0 12l5.9-1.1L3 4.5l6.4 2.9Z" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C99A2E]/60" />
    </div>
  );

  return (
    <div className="bg-[#FBF6E9] font-sans text-[#2B2112]">
      <div className="mx-auto max-w-4xl space-y-6 px-4 pb-40 pt-8 sm:space-y-8 sm:px-6 sm:pt-12 lg:pb-16">
        {/* Intro + search */}
        <div className="text-center">
          <p className={eyebrow}>Order tracking</p>
          <h1 className="mt-3 text-balance font-serif text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-[46px]">
            Where is my <span className="italic text-[#8A6510]">order?</span>
          </h1>
          <div className="mt-5">{goldRule}</div>
          <p className="mx-auto mt-5 max-w-md text-[14px] leading-relaxed text-[#2B2112]/65">
            Enter the order number from your confirmation message, or the phone number you used at checkout.
          </p>

          <form
            onSubmit={handleSearch}
            className="mx-auto mt-7 flex max-w-xl items-center gap-2 rounded-full border border-[#E0B04A]/60 bg-white p-1.5 shadow-[0_18px_40px_-26px_rgba(43,33,18,0.5)] focus-within:border-[#C99A2E] focus-within:ring-4 focus-within:ring-[#E0B04A]/20"
          >
            <Search className="ml-3.5 h-[18px] w-[18px] shrink-0 text-[#8A6510]" aria-hidden />
            <input
              type="text"
              inputMode="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Order number or phone"
              aria-label="Order number or phone number"
              className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-[#2B2112] placeholder:text-[#2B2112]/40 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSearchingApi}
              className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#2B2112] px-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] disabled:opacity-60 sm:px-8"
            >
              {isSearchingApi ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#F4DE9A] border-t-transparent" />
              ) : null}
              {isSearchingApi ? 'Searching' : 'Track'}
            </button>
          </form>
        </div>

        {activeOrder ? (
          <>
            {/* Summary */}
            <section className="overflow-hidden rounded-[24px] bg-[#2B2112] text-[#FBF6E9] shadow-[0_28px_60px_-34px_rgba(43,33,18,0.8)]">
              <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-8">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#E0B04A]">Order</p>
                  <h2 className="mt-2 break-all font-serif text-[28px] font-semibold leading-none text-[#F4DE9A] sm:text-[36px]">
                    #{activeOrder.id}
                  </h2>
                  <p className="mt-3 text-[12px] text-[#FBF6E9]/60">
                    Placed{' '}
                    {new Date(activeOrder.date).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-[#F4DE9A] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#2B2112]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2B2112]" />
                  {activeOrder.status}
                </span>
              </div>
              <dl className="grid grid-cols-2 border-t border-[#E0B04A]/25 sm:grid-cols-3">
                {[
                  { k: 'Total', v: money(activeOrder.total) },
                  { k: 'Payment', v: activeOrder.paymentMethod || 'Cash on delivery' },
                  activeOrder.estimatedDelivery
                    ? { k: 'Expected', v: activeOrder.estimatedDelivery }
                    : activeOrder.trackingNumber
                      ? { k: 'Tracking no.', v: activeOrder.trackingNumber }
                      : null,
                ]
                  .filter((x): x is { k: string; v: string } => Boolean(x))
                  .map((x, i) => (
                    <div
                      key={x.k}
                      className={`px-5 py-4 sm:px-8 ${i > 0 ? 'border-l border-[#E0B04A]/25' : ''} ${
                        i === 2 ? 'col-span-2 border-t border-l-0 sm:col-span-1 sm:border-l sm:border-t-0' : ''
                      }`}
                    >
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E0B04A]">{x.k}</dt>
                      <dd className="mt-1 text-[14px] font-medium leading-snug text-[#FBF6E9]">{x.v}</dd>
                    </div>
                  ))}
              </dl>
            </section>

            {/* Progress */}
            <section className={`${card} p-5 sm:p-8`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif text-[20px] font-semibold">Delivery progress</h3>
                {!offTrack && (
                  <span className="text-[11px] font-medium text-[#8A6510]">
                    {currentStep + 1} of {statusSteps.length}
                  </span>
                )}
              </div>

              {offTrack ? (
                <div className="mt-5 rounded-2xl border border-[#E0B04A]/50 bg-[#FBF3DF] p-5">
                  <p className="font-serif text-[18px] font-semibold">This order is {activeOrder.status.toLowerCase()}.</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#2B2112]/70">
                    Message us if you want to know more or need a hand with it.
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop horizontal */}
                  <ol className="relative mt-8 hidden grid-cols-7 sm:grid">
                    <span className="absolute left-[7.14%] right-[7.14%] top-[17px] h-px bg-[#E6D9AE]" aria-hidden />
                    <span
                      className="absolute left-[7.14%] top-[17px] h-px bg-[#C99A2E] transition-all duration-700"
                      style={{ width: `calc((100% - 14.28%) * ${currentStep / (statusSteps.length - 1)})` }}
                      aria-hidden
                    />
                    {statusSteps.map((step, idx) => {
                      const Icon = step.icon;
                      const done = idx < currentStep;
                      const now = idx === currentStep;
                      return (
                        <li key={step.title} className="relative flex flex-col items-center text-center" aria-current={now ? 'step' : undefined}>
                          <span
                            className={`flex h-[35px] w-[35px] items-center justify-center rounded-full border transition-all ${
                              now
                                ? 'border-[#2B2112] bg-[#2B2112] text-[#F4DE9A] ring-[5px] ring-[#E0B04A]/30'
                                : done
                                  ? 'border-[#C99A2E] bg-[#C99A2E] text-white'
                                  : 'border-[#E6D9AE] bg-white text-[#2B2112]/30'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span
                            className={`mt-3 px-1 text-[12px] leading-tight ${
                              now ? 'font-semibold text-[#2B2112]' : done ? 'font-medium text-[#2B2112]/80' : 'text-[#2B2112]/40'
                            }`}
                          >
                            {step.title}
                          </span>
                        </li>
                      );
                    })}
                  </ol>

                  {/* Mobile vertical */}
                  <ol className="mt-6 sm:hidden">
                    {statusSteps.map((step, idx) => {
                      const Icon = step.icon;
                      const done = idx < currentStep;
                      const now = idx === currentStep;
                      const last = idx === statusSteps.length - 1;
                      return (
                        <li key={step.title} className="flex gap-4" aria-current={now ? 'step' : undefined}>
                          <div className="flex flex-col items-center">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                                now
                                  ? 'border-[#2B2112] bg-[#2B2112] text-[#F4DE9A] ring-4 ring-[#E0B04A]/30'
                                  : done
                                    ? 'border-[#C99A2E] bg-[#C99A2E] text-white'
                                    : 'border-[#E6D9AE] bg-white text-[#2B2112]/30'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            {!last && <span className={`w-px flex-1 min-h-[22px] ${done ? 'bg-[#C99A2E]' : 'bg-[#E6D9AE]'}`} />}
                          </div>
                          <div className={`pt-1.5 ${last ? '' : 'pb-5'}`}>
                            <p className={`text-[14px] leading-tight ${now ? 'font-semibold' : done ? 'font-medium text-[#2B2112]/80' : 'text-[#2B2112]/40'}`}>
                              {step.title}
                              {now && (
                                <span className="ml-2 rounded-full bg-[#FBF3DF] px-2 py-0.5 align-middle text-[9px] font-semibold uppercase tracking-[0.16em] text-[#8A6510]">
                                  Now
                                </span>
                              )}
                            </p>
                            {(now || done) && <p className="mt-0.5 text-[12px] text-[#2B2112]/50">{step.desc}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
            </section>

            {/* Delivery + payment */}
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
              <section className={`${card} p-5 sm:p-6`}>
                <p className={eyebrow}>Delivering to</p>
                <p className="mt-3 font-serif text-[20px] font-semibold leading-tight">
                  {activeOrder.shippingAddress?.fullName || 'Customer'}
                </p>
                <div className="mt-3 space-y-1 text-[14px] leading-relaxed text-[#2B2112]/70">
                  {activeOrder.shippingAddress?.phone && <p>{activeOrder.shippingAddress.phone}</p>}
                  {activeOrder.shippingAddress?.street && <p>{activeOrder.shippingAddress.street}</p>}
                  <p>
                    {[activeOrder.shippingAddress?.city, activeOrder.shippingAddress?.country].filter(Boolean).join(', ')}
                  </p>
                </div>
              </section>

              <section className={`${card} p-5 sm:p-6`}>
                <p className={eyebrow}>Payment</p>
                <dl className="mt-3 space-y-2.5 text-[14px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#2B2112]/55">Method</dt>
                    <dd className="text-right font-medium">{activeOrder.paymentMethod || 'Cash on delivery'}</dd>
                  </div>
                  {activeOrder.paymentMethod === 'bKash Send Money (Manual)' && (
                    <>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#2B2112]/55">bKash sender</dt>
                        <dd className="font-medium">
                          {activeOrder.paymentSenderNumber
                            ? `${activeOrder.paymentSenderNumber.substring(0, 3)}•••••${activeOrder.paymentSenderNumber.substring(8)}`
                            : 'N/A'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#2B2112]/55">Transaction ID</dt>
                        <dd className="break-all text-right font-medium">{activeOrder.paymentTrxId || 'N/A'}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-[#2B2112]/55">Status</dt>
                        <dd
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                            activeOrder.paymentStatus === 'Verified'
                              ? 'bg-emerald-50 text-emerald-700'
                              : activeOrder.paymentStatus === 'Rejected'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-[#FBF3DF] text-[#8A6510]'
                          }`}
                        >
                          {activeOrder.paymentStatus || 'Pending'}
                        </dd>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between gap-3 border-t border-[#EFE6CC] pt-2.5">
                    <dt className="text-[#2B2112]/55">Subtotal</dt>
                    <dd className="font-medium">{money(activeOrder.subtotal || activeOrder.total)}</dd>
                  </div>
                  {activeOrder.discount !== undefined && activeOrder.discount > 0 && (
                    <div className="flex justify-between gap-3 text-emerald-700">
                      <dt>{activeOrder.promoCode ? `Code ${activeOrder.promoCode}` : 'Discount'}</dt>
                      <dd className="font-medium">-{money(activeOrder.discount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#2B2112]/55">Delivery</dt>
                    <dd className="font-medium">
                      {activeOrder.shippingFee === 0 ? 'Free' : money(activeOrder.shippingFee ?? 60)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-[#E0B04A]/40 pt-3">
                    <dt className="font-serif text-[16px] font-semibold">Total</dt>
                    <dd className="font-serif text-[22px] font-semibold text-[#8A6510]">{money(activeOrder.total)}</dd>
                  </div>
                </dl>
              </section>
            </div>

            {/* Items */}
            <section className={`${card} p-5 sm:p-6`}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-serif text-[20px] font-semibold">Your items</h3>
                <span className="text-[12px] text-[#2B2112]/50">{activeOrder.items?.length || 0} in this order</span>
              </div>
              <ul className="mt-4 divide-y divide-[#EFE6CC]">
                {activeOrder.items?.map((item, idx) => {
                  const hex = item.selectedColor ? getProductVariationColorHex(item.product, item.selectedColor) : null;
                  return (
                    <li key={idx} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                      <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-[#E6D9AE] bg-[#FBF6E9] ring-1 ring-inset ring-[#E0B04A]/30">
                        <SafeImage
                          src={getProductVariationImage(item.product, item.selectedColor)}
                          alt={item.product?.name || 'Product'}
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 font-serif text-[16px] font-semibold leading-snug">
                          {item.product?.name || 'Falak Closet item'}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#2B2112]/60">
                          {item.selectedColor && (
                            <span className="inline-flex items-center gap-1.5">
                              {hex && (
                                <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                              )}
                              {item.selectedColor}
                            </span>
                          )}
                          {item.selectedSize && <span>Size {item.selectedSize}</span>}
                          <span>Qty {item.quantity}</span>
                        </p>
                        {activeOrder.status === 'Delivered' && item.product?.slug && (
                          <Link
                            href={`/product/${item.product.slug}?writeReview=true`}
                            className="mt-2 inline-block border-b border-[#2B2112] pb-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] hover:border-[#C99A2E] hover:text-[#8A6510]"
                          >
                            Write a review
                          </Link>
                        )}
                      </div>
                      <p className="shrink-0 font-serif text-[17px] font-semibold text-[#8A6510]">
                        {money((item.product?.price || 0) * item.quantity)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Actions */}
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={handlePrintInvoice}
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#2B2112] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016]"
              >
                <Printer className="h-4 w-4" /> Receipt
              </button>
              <Link
                href="/shop"
                className="flex h-12 items-center justify-center gap-2 rounded-full border border-[#2B2112]/25 px-8 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors hover:border-[#2B2112] hover:bg-[#FBF3DF]"
              >
                Continue shopping <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        ) : searched ? (
          <section className={`${card} px-6 py-12 text-center`}>
            <SearchX className="mx-auto h-9 w-9 text-[#C99A2E]" strokeWidth={1.4} />
            <h3 className="mt-4 font-serif text-[22px] font-semibold">We could not find that order</h3>
            <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-[#2B2112]/65">
              Nothing matches <span className="font-medium text-[#2B2112]">&quot;{inputQuery}&quot;</span>. Check the order
              number in your confirmation message, or try the phone number you used at checkout.
            </p>
          </section>
        ) : (
          <>
            {orders.length > 0 && (
              <section className={`${card} p-5 sm:p-6`}>
                <p className={eyebrow}>Your recent orders</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {orders.slice(0, 4).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setInputQuery(o.id);
                        setActiveOrder(o);
                        setSearched(true);
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E6D9AE] bg-[#FBF6E9] px-4 text-[13px] font-medium transition-colors hover:border-[#C99A2E] hover:bg-[#FBF3DF]"
                    >
                      #{o.id}
                      <span className="text-[#C99A2E]">·</span>
                      <span className="text-[#2B2112]/65">{money(o.total)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <ol className="grid gap-4 sm:grid-cols-3 sm:gap-6">
              {[
                { n: '01', t: 'Find your number', d: 'It is in the confirmation message we sent after you ordered.' },
                { n: '02', t: 'Enter it above', d: 'Or use the phone number you gave at checkout.' },
                { n: '03', t: 'See every step', d: 'Status, delivery details, your items and a printable receipt.' },
              ].map((x) => (
                <li key={x.n} className={`${card} p-5 sm:p-6`}>
                  <span className="font-serif text-[28px] italic leading-none text-[#C99A2E]">{x.n}</span>
                  <p className="mt-3 font-serif text-[18px] font-semibold">{x.t}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#2B2112]/65">{x.d}</p>
                </li>
              ))}
            </ol>
          </>
        )}

        {/* Support */}
        <section className="flex flex-col items-center gap-4 rounded-[20px] border border-[#E0B04A]/50 bg-[#FBF3DF] px-6 py-7 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <h4 className="font-serif text-[18px] font-semibold">Need help with an order?</h4>
            <p className="mt-1 text-[13px] text-[#2B2112]/65">Address change, a late parcel or a return. Talk to us.</p>
          </div>
          <Link
            href="/how-to-order"
            className="flex h-11 shrink-0 items-center justify-center rounded-full border border-[#2B2112] px-7 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors hover:bg-[#2B2112] hover:text-[#F4DE9A]"
          >
            Contact us
          </Link>
        </section>
      </div>

      {showReceipt && activeOrder && <ReceiptModal order={activeOrder} onClose={() => setShowReceipt(false)} />}
    </div>
  );
}

export default function TrackClient() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-stone-500">Loading order details preview…</div>
      }
    >
      <TrackContent />
    </Suspense>
  );
}
