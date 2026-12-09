'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { HeroSlideView } from '@/lib/heroSlides';
import { Star8 } from '@/components/ui/Ornament';

interface HeroCarouselProps {
  /** Active slides, fetched server-side (see src/lib/heroSlides.ts). */
  slides: HeroSlideView[];
}

/** Horizontal px a swipe must travel before it counts as prev/next. */
const SWIPE_THRESHOLD = 48;

export function HeroCarousel({ slides }: HeroCarouselProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Autoplay pauses on hover/focus/touch so a reader can dwell on a slide.
  useEffect(() => {
    if (isPaused || slides.length < 2) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [isPaused, slides.length]);

  if (slides.length === 0) return null;

  const safeIndex = Math.min(currentSlide, slides.length - 1);
  const handleNext = () => setCurrentSlide((prev) => (prev + 1) % slides.length);
  const handlePrev = () => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);

  const dotsEl = (
            <div className="flex items-center gap-1.5">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentSlide(idx)}
                  className={`relative h-1 rounded-full transition-all duration-300 cursor-pointer after:absolute after:-inset-3 after:content-[''] ${safeIndex === idx ? 'w-7 bg-[#2B2112]' : 'w-2 bg-[#2B2112]/25 hover:bg-[#2B2112]/45'}`}
                  aria-label={`Go to slide ${idx + 1}`}
                  aria-current={safeIndex === idx}
                />
              ))}
            </div>
  );

  return (
    <div
      className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-3 mb-3 sm:my-6"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
        setIsPaused(true);
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current != null) {
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          if (Math.abs(dx) > SWIPE_THRESHOLD) {
            if (dx < 0) handleNext();
            else handlePrev();
          }
        }
        touchStartX.current = null;
        // Give the reader a beat before autoplay resumes.
        setTimeout(() => setIsPaused(false), 4000);
      }}
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#E0B04A]/30 bg-[#FBF6E9] sm:rounded-3xl">
        {/* The whole artwork is always visible: the frame uses the image's own 2000x738 ratio. */}
        <div className="relative aspect-[4/3.7] w-full sm:aspect-[16/9] lg:aspect-[2000/738]">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              aria-hidden={safeIndex !== idx}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${safeIndex === idx ? 'opacity-100' : 'opacity-0'}`}
            >
              <Image
                src={slide.image}
                alt=""
                fill
                priority={idx === 0}
                loading={idx === 0 ? 'eager' : 'lazy'}
                sizes="(max-width: 1280px) 100vw, 1216px"
                className="object-cover object-[88%_center] lg:object-center"
              />
            </div>
          ))}

          {/* Copy sits over a soft ivory fade: from the left on laptop, from the bottom on phone/tablet */}
          <div className="absolute inset-0 flex items-end bg-gradient-to-t from-[#FBF6E9] from-30% via-[#FBF6E9]/55 via-50% to-transparent to-72% lg:items-center lg:bg-gradient-to-r lg:from-30% lg:via-[#FBF6E9]/70 lg:via-50% lg:to-transparent lg:to-75%">
            <HeroCopy slide={slides[safeIndex]} aside={slides.length > 1 ? dotsEl : null} className="w-full px-5 pb-5 sm:px-8 sm:pb-7 lg:w-auto lg:max-w-[46%] lg:pb-0 lg:pl-14 lg:pr-0" />
          </div>
        </div>

        {slides.length > 1 && (
          <div className="hidden items-center justify-center gap-3 pb-5 lg:flex lg:absolute lg:bottom-5 lg:left-14 lg:justify-start lg:pb-0">
            <button
              onClick={handlePrev}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#C99A2E]/50 bg-white/70 text-[#2B2112] transition-colors hover:bg-[#2B2112] hover:text-[#F4DE9A] active:scale-90 cursor-pointer sm:flex"
              aria-label="Previous slide"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {dotsEl}
            <button
              onClick={handleNext}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#C99A2E]/50 bg-white/70 text-[#2B2112] transition-colors hover:bg-[#2B2112] hover:text-[#F4DE9A] active:scale-90 cursor-pointer sm:flex"
              aria-label="Next slide"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function HeroCopy({ slide, aside = null, className = '' }: { slide: HeroSlideView; aside?: React.ReactNode; className?: string }) {
  return (
    <div key={slide.id} className={`animate-in fade-in slide-in-from-bottom-2 duration-700 ${className}`}>
      <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8A6510] sm:text-[11px] sm:tracking-[0.26em]">
        <Star8 className="h-3 w-3 text-[#C99A2E] sm:h-3.5 sm:w-3.5" />
        <span className="truncate">{(slide.tag || 'Special Offer').split(',')[0].trim()}</span>
      </p>
      <h2 className="mt-2 font-serif text-[24px] font-medium leading-[1.14] tracking-tight text-[#2B2112] line-clamp-2 sm:text-4xl lg:mt-2.5 lg:line-clamp-none lg:text-[40px] xl:text-[46px]">
        {slide.title}
      </h2>
      {slide.subtitle && (
        <p className="mt-1.5 line-clamp-1 text-[13px] leading-snug text-[#2B2112]/70 sm:text-[15px] lg:mt-2 lg:line-clamp-none lg:text-base">{slide.subtitle}</p>
      )}
      <div className="mt-4 flex items-center justify-between gap-6 lg:mt-6 lg:justify-start">
        <Link
          href={slide.ctaLink}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#2B2112] px-6 text-[13px] font-medium tracking-wide text-[#F4DE9A] transition-colors hover:bg-[#3F3016] active:scale-[0.98] sm:min-h-[48px] sm:px-8 sm:text-sm"
        >
          {slide.ctaText}
          <ArrowRight className="h-4 w-4" />
        </Link>
        {aside && <div className="lg:hidden">{aside}</div>}
        <Link href="/how-to-order" className="hidden min-h-[48px] items-center border-b border-[#C99A2E] text-sm font-medium text-[#2B2112] transition-colors hover:text-[#8A6510] lg:inline-flex">
          How to order
        </Link>
      </div>
    </div>
  );
}
