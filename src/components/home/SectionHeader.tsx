import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Star8 } from '@/components/ui/Ornament';

/** Callers pass ALL-CAPS titles; show them in normal sentence case. */
function sentenceCase(t: string) {
  return t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t;
}

/** Shared heading for home product sections: gold eyebrow, serif title, "View all" link. */
export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  href,
  linkLabel = 'View all',
  compact = false
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  href: string;
  linkLabel?: string;
  /** Smaller variant for use inside the product page. */
  compact?: boolean;
}) {
  const link = (
    <Link
      href={href}
      aria-label={`${linkLabel}: ${sentenceCase(title)}`}
      className="group inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#2B2112] transition-colors hover:text-[#8A6510] sm:rounded-full sm:border sm:border-[#E0B04A]/60 sm:px-4 sm:py-2 sm:hover:border-[#C99A2E] sm:hover:bg-[#FBF3DF]"
    >
      {compact ? null : linkLabel}
      <ArrowRight className="h-4 w-4 text-[#C99A2E] transition-transform group-hover:translate-x-1" />
    </Link>
  );

  if (compact) {
    return (
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-serif text-xl font-semibold leading-tight tracking-tight text-[#2B2112] sm:text-2xl">{sentenceCase(title)}</h2>
        {link}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[1fr_auto] items-end gap-x-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
      <div className="min-w-0 sm:col-start-2 sm:text-center">
        {eyebrow && (
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8A6510] sm:justify-center sm:text-[11px]">
            <Star8 className="h-3 w-3 text-[#C99A2E]" />
            {eyebrow}
          </p>
        )}
        <h2 className="mt-1 font-serif text-[22px] font-semibold leading-tight tracking-tight text-[#2B2112] sm:mt-1.5 sm:text-[34px]">
          {sentenceCase(title)}
        </h2>
        <span aria-hidden className="mt-2 hidden h-px w-24 bg-gradient-to-r from-transparent via-[#C99A2E] to-transparent sm:mx-auto sm:block" />
        {subtitle && <p className="mt-1 line-clamp-1 text-[13px] text-[#2B2112]/55 sm:mt-2 sm:line-clamp-2 sm:text-sm">{subtitle}</p>}
      </div>
      <div className="sm:col-start-3 sm:justify-self-end">{link}</div>
    </div>
  );
}
