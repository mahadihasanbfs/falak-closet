'use client';

import React from 'react';
import Link from 'next/link';
import { Megaphone, ArrowRight } from 'lucide-react';
import { usePathname } from 'next/navigation';
import type { Announcement } from '@/lib/siteSettings';

/**
 * Slim top-of-page bar. Shows only the admin-managed announcement
 * (Settings → Announcement Bar). Always visible while active.
 */
export function AnnouncementBar({ announcement }: { announcement: Announcement }) {
  const pathname = usePathname();
  // Admin and Landing pages have their own chrome.
  if (!announcement.isActive || !announcement.message || pathname?.startsWith('/admin') || pathname?.startsWith('/landing')) {
    return null;
  }

  const link = announcement.link.trim();
  const safeLink = link.startsWith('/') || /^https?:\/\//i.test(link) ? link : null;

  return (
    <div className="bg-[#FBF6E9] text-[#2B2112] border-b border-[#E0B04A]/40" role="region" aria-label="Store announcement">
      <div className="relative max-w-7xl mx-auto px-10 h-9 flex items-center justify-center gap-2.5 text-xs sm:text-[13px] font-medium tracking-[0.02em]">
        <Megaphone className="w-4 h-4 text-[#7A5A0E] shrink-0" />
        <p className="truncate text-center">
          <span className="font-semibold text-[#2B2112]">{announcement.message}</span>
          {safeLink && (
            <Link href={safeLink} className="ml-2 inline-flex items-center gap-1 underline underline-offset-2 hover:text-[#7A5A0E] transition-colors">
              {announcement.linkLabel || 'Learn more'}
              <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </p>

      </div>
    </div>
  );
}
