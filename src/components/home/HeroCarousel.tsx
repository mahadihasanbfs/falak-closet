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


export function HeroCarousel({ slides }: HeroCarouselProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Autoplay pauses on hover/focus/touch so a reader can dwell on a slide.
  useEffect(() => {
    if (isPaused || slides.length < 2) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [isPaused, slides.length]);

  useEffect(() => () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  }, []);

  if (slides.length === 0) return null;

  const safeIndex = Math.min(currentSlide, slides.length - 1);
  const handleNext = () => setCurrentSlide((prev) => (prev + 1) % slides.length);
  const handlePrev = () => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);

  /** Touch pauses autoplay; it resumes a few seconds after the finger lifts. */
  const pauseForTouch = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    setIsPaused(true);
  };
  const resumeLater = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setIsPaused(false), 4000);
  };

  return (
    <div
      className="relative mx-auto mb-3 mt-3 w-full max-w-7xl sm:my-6 lg:px-8"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Phone/tablet: swipeable cards, the next one peeks in from the right. */}
      <MobilePeek
        slides={slides}
        index={safeIndex}
        paused={isPaused}
        onIndexChange={setCurrentSlide}
        onTouchStart={pauseForTouch}
        onTouchEnd={resumeLater}
      />

      {/* Laptop: one wide banner with the copy over a soft ivory fade. */}
      <div className="relative hidden overflow-hidden rounded-3xl border border-[#E0B04A]/30 bg-[#FBF6E9] lg:block">
        {/* 5:2 matches HERO_IMAGE in src/lib/heroImage.ts */}
        <div className="relative aspect-[5/2] w-full">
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
                sizes="1216px"
                className="object-cover object-center"
              />
            </div>
          ))}
          <div className="absolute inset-0 flex items-center bg-gradient-to-r from-[#FBF6E9] from-30% via-[#FBF6E9]/70 via-50% to-transparent to-75%">
            <HeroCopy slide={slides[safeIndex]} className="w-auto max-w-[46%] pl-14" />
          </div>
        </div>

        {slides.length > 1 && (
          <div className="absolute bottom-5 left-14 flex items-center gap-3">
            <button
              onClick={handlePrev}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C99A2E]/50 bg-white/70 text-[#2B2112] transition-colors hover:bg-[#2B2112] hover:text-[#F4DE9A] active:scale-90 cursor-pointer"
              aria-label="Previous slide"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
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
            <button
              onClick={handleNext}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C99A2E]/50 bg-white/70 text-[#2B2112] transition-colors hover:bg-[#2B2112] hover:text-[#F4DE9A] active:scale-90 cursor-pointer"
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

function MobilePeek({
  slides,
  index,
  paused,
  onIndexChange,
  onTouchStart,
  onTouchEnd
}: {
  slides: HeroSlideView[];
  index: number;
  paused: boolean;
  onIndexChange: (i: number) => void;
  onTouchStart: () => void;
  onTouchEnd: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fromScroll = useRef(false);

  // Autoplay/progress taps move the track; a finger swipe only updates the index.
  useEffect(() => {
    if (fromScroll.current) {
      fromScroll.current = false;
      return;
    }
    const track = trackRef.current;
    const card = cardRefs.current[index];
    if (!track || !card) return;
    track.scrollTo({ left: card.offsetLeft - track.offsetLeft - 16, behavior: 'smooth' });
  }, [index]);

  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    cardRefs.current.forEach((card, i) => {
      if (!card) return;
      const mid = card.offsetLeft - track.offsetLeft + card.clientWidth / 2;
      const d = Math.abs(mid - center);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    if (best !== index) {
      fromScroll.current = true;
      onIndexChange(best);
    }
  };

  const single = slides.length === 1;
  const current = slides[index] ?? slides[0];

  return (
    <div className="lg:hidden">
      <div
        ref={trackRef}
        onScroll={onScroll}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-4 px-4 sm:gap-6 sm:scroll-px-6 sm:px-6"
      >
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            aria-hidden={i !== index}
            className="w-full shrink-0 snap-start"
          >
            <Link
              href={slide.ctaLink}
              tabIndex={i === index ? 0 : -1}
              className="relative block aspect-[5/2] overflow-hidden rounded-2xl bg-[#FBF6E9] ring-1 ring-[#EFE6CC] transition-transform active:scale-[0.99]"
            >
              <Image
                src={slide.image}
                alt={slide.title}
                fill
                priority={i === 0}
                loading={i === 0 ? 'eager' : 'lazy'}
                sizes="(max-width: 1024px) 100vw"
                className="object-cover"
              />
            </Link>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between px-5 sm:px-7">
        <div className="flex items-center gap-1.5">
          {!single &&
            slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onIndexChange(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === index}
                className={`relative h-[3px] overflow-hidden rounded-full bg-[#2B2112]/12 transition-all duration-300 after:absolute after:-inset-3 after:content-[''] ${i === index ? 'w-8' : 'w-3'}`}
              >
                {i === index && (
                  <span
                    key={`${s.id}-${index}`}
                    className="absolute inset-0 origin-left bg-[#2B2112] [animation:hero-progress_6s_linear_forwards]"
                    style={{ animationPlayState: paused ? 'paused' : 'running' }}
                  />
                )}
              </button>
            ))}
        </div>
        <Link
          href={current.ctaLink}
          className="inline-flex min-h-[32px] items-center gap-1 text-[12px] font-medium tracking-wide text-[#2B2112]"
        >
          {current.ctaText || 'Shop now'}
          <ArrowRight className="h-3.5 w-3.5 text-[#C99A2E]" />
        </Link>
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
