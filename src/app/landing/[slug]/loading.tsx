/** Placeholder with the same shape as the landing page, so nothing jumps when it arrives. */
export default function LandingSkeleton() {
  const block = 'rounded-md bg-stone-200/70';
  const section = 'mx-auto max-w-6xl px-4 md:px-6';

  return (
    <div className="min-h-screen animate-pulse bg-white motion-reduce:animate-none" role="status" aria-label="লোড হচ্ছে">
      {/* offer strip and header */}
      <div className="h-10 bg-[#2B2112] md:h-11" />
      <div className="border-b border-[#E0B04A]/50 bg-[#FFF9EA]">
        <div className={`${section} flex h-16 items-center justify-between`}>
          <div className="h-12 w-44 rounded-lg bg-[#F1E4BF]" />
          <div className="h-11 w-28 rounded-full bg-[#F1E4BF] sm:w-36" />
        </div>
      </div>

      {/* photo and product details */}
      <div className="bg-[#FFF9EA]">
        <div className={`${section} grid gap-6 pb-8 pt-4 md:grid-cols-2 md:items-center md:gap-10 md:py-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-14`}>
          <div className="flex flex-col gap-3 lg:h-[clamp(440px,calc(100dvh-190px),620px)] lg:flex-row-reverse">
            <div className="aspect-[4/5] w-full rounded-2xl bg-[#F1E4BF]/70 lg:h-full lg:w-auto" />
            <div className="flex gap-2 overflow-hidden lg:w-[68px] lg:flex-col">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-[72px] w-[60px] shrink-0 rounded-lg bg-[#F1E4BF]/70 lg:w-16" />
              ))}
            </div>
          </div>
          <div>
            <div className={`${block} h-4 w-32`} />
            <div className={`${block} mt-4 h-9 w-4/5`} />
            <div className={`${block} mt-3 h-9 w-3/5`} />
            <div className={`${block} mt-6 h-10 w-32`} />
            <div className={`${block} mt-5 h-12 w-full`} />
            <div className="mt-6 h-14 w-full rounded-full bg-stone-300/80" />
            <div className={`${block} mt-6 h-14 w-full`} />
          </div>
        </div>
      </div>

      {/* colour cards */}
      <div className={`${section} py-10`}>
        <div className={`${block} mx-auto h-7 w-44`} />
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i}>
              <div className={`${block} aspect-[4/5] w-full`} />
              <div className={`${block} mt-2 h-10 w-full`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
