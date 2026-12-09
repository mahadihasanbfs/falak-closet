'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Copy, Check, Tag } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { PromotionBanner } from '@/lib/promotionBanners';
import { Product } from '@/data/products';
import { SmartImage } from '@/components/ui/SmartImage';

interface CountdownTimerProps {
  saleEndsAt: string;
}

function CountdownTimer({ saleEndsAt }: CountdownTimerProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const diff = now === null ? 0 : Math.max(0, new Date(saleEndsAt).getTime() - now);
  const parts = [
    { label: 'Hours', value: Math.floor(diff / 3600000) },
    { label: 'Min', value: Math.floor((diff % 3600000) / 60000) },
    { label: 'Sec', value: Math.floor((diff % 60000) / 1000) }
  ];

  return (
    <div className="flex items-center gap-2" aria-label="Time left">
      {parts.map((p, i) => (
        <React.Fragment key={p.label}>
          <div className="flex min-w-[56px] flex-col items-center rounded-xl bg-[#2B2112] px-3 py-2">
            <span className="font-serif text-[22px] font-semibold leading-none tabular-nums text-[#F4DE9A]">{String(p.value).padStart(2, '0')}</span>
            <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#FBF6E9]/60">{p.label}</span>
          </div>
          {i < parts.length - 1 && <span className="font-serif text-xl text-[#C99A2E]">:</span>}
        </React.Fragment>
      ))}
    </div>
  );
}

interface LivePromotionsClientProps {
  banners: PromotionBanner[];
  flashProducts: Product[];
  saleEndsAt: string | null;
}

export default function LivePromotionsClient({
  banners,
  flashProducts,
  saleEndsAt
}: LivePromotionsClientProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopyCode = (code: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch (err) {
        console.error('Fallback copy failed', err);
      }
      document.body.removeChild(textarea);
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-8 text-[#2B2112] sm:px-6 sm:pt-12 lg:px-8 lg:pb-16">
      <header className="mx-auto max-w-2xl text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#8A6510]">Offers</p>
        <h1 className="mt-3 font-serif text-[34px] leading-[1.1] sm:text-5xl">
          Live offers &amp; <em className="text-[#8A6510]">promo codes</em>
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#2B2112]/65">
          Copy a code, then paste it in your cart to save on your hijabs. Pay when it arrives.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3 text-[#C99A2E]" aria-hidden>
          <span className="h-px w-14 bg-[#E0B04A]/60" />
          <span className="text-[10px]">✦</span>
          <span className="h-px w-14 bg-[#E0B04A]/60" />
        </div>
      </header>

      {banners.length === 0 ? (
        <div className="mx-auto mt-12 max-w-md rounded-3xl border border-dashed border-[#E0B04A]/60 bg-[#FFFDF8] px-6 py-14 text-center">
          <Tag className="mx-auto h-8 w-8 text-[#C99A2E]" strokeWidth={1.4} />
          <h3 className="mt-4 font-serif text-xl">No live offers right now</h3>
          <p className="mt-2 text-sm text-[#2B2112]/60">New codes are on the way. Check back soon.</p>
          <Link href="/shop" className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-[#2B2112] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4DE9A]">
            Shop hijabs <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-5 sm:mt-12 md:grid-cols-2 lg:grid-cols-3">
          {banners.map((promo) => (
            <article key={promo.id} className="flex flex-col overflow-hidden rounded-[20px] border border-[#E0B04A]/45 bg-[#FFFDF8] shadow-[0_20px_44px_-32px_rgba(43,33,18,0.5)]">
              {promo.bannerImage && (
                <div className="relative h-44 w-full overflow-hidden bg-[#F3ECDA]">
                  <SmartImage src={promo.bannerImage} alt={promo.title} fill sizes="(max-width: 768px) 100vw, 400px" className="object-cover" />
                </div>
              )}
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[#2B2112] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F4DE9A]">
                    {promo.discountBadge}
                  </span>
                  {promo.minSpend !== null && promo.minSpend > 0 && (
                    <span className="text-[12px] text-[#2B2112]/55">Min. ৳{promo.minSpend.toLocaleString()}</span>
                  )}
                </div>
                <h3 className="mt-4 font-serif text-[21px] leading-snug">{promo.title}</h3>
                {promo.subtitle && <p className="mt-1.5 text-[14px] leading-relaxed text-[#2B2112]/65">{promo.subtitle}</p>}

                {promo.code && (
                  <div className="mt-auto pt-6">
                    <div className="flex items-stretch overflow-hidden rounded-xl border border-dashed border-[#C99A2E] bg-[#FBF3DF]">
                      <span className="flex flex-1 items-center px-4 font-mono text-[15px] font-semibold uppercase tracking-[0.14em]">{promo.code}</span>
                      <button
                        onClick={() => handleCopyCode(promo.code!)}
                        className="flex items-center gap-1.5 bg-[#2B2112] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] cursor-pointer"
                      >
                        {copiedCode === promo.code ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        {copiedCode === promo.code ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {flashProducts.length > 0 && (
        <section className="mt-16 border-t border-[#E6D9AE] pt-12 sm:mt-20">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#8A6510]">Flash sale</p>
              <h2 className="mt-2 font-serif text-3xl sm:text-4xl">On sale now</h2>
              <p className="mt-2 text-[14px] text-[#2B2112]/60">Limited time. When the timer ends, the price goes back up.</p>
            </div>
            {saleEndsAt && <CountdownTimer saleEndsAt={saleEndsAt} />}
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {flashProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
