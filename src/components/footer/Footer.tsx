'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { SiteIdentity } from '@/lib/siteSettings';

/** "@handle" / digits → full https URL; plain https passes through. */
function socialHref(value: string, base: string): string {
  const v = (value || '').trim();
  if (!v) return '#';
  if (/^https?:\/\//i.test(v)) return v;
  return `${base}/${v.replace(/^@/, '')}`;
}



interface SocialLink {
  href: string;
  label: string;
  Icon: string
}

export function Footer({ identity }: { identity: SiteIdentity }) {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin') || pathname?.startsWith('/landing')) {
    return null;
  }

  // Only configured channels render — no more placeholder instagram.com links.
  const socials: SocialLink[] = [];
  if (identity.instagram) socials.push({ href: socialHref(identity.instagram, 'https://instagram.com'), label: 'Instagram', Icon: "/icons/instagram.svg" });
  if (identity.facebook) socials.push({ href: socialHref(identity.facebook, 'https://facebook.com'), label: 'Facebook', Icon: "/icons/facebook.svg" });
  if (identity.whatsapp) socials.push({ href: socialHref(identity.whatsapp, 'https://wa.me'), label: 'WhatsApp', Icon: "/icons/whatsapp.svg" });
  if (identity.youtube) socials.push({ href: socialHref(identity.youtube, 'https://youtube.com'), label: 'YouTube', Icon: "/icons/youtube.svg" });

  const rawAddress = identity.address || 'Mirpur Dhaka Bangladesh';
  const addresses = rawAddress.split(/[|\n;]/).map(a => a.trim()).filter(Boolean);
  const phone = identity.contactPhone || '01799-775487';
  const phoneClean = phone.replace(/[^+\d]/g, '');
  const email = identity.contactEmail || 'info@falakcloset.com';

  const whatsappHref = identity.whatsapp ? socialHref(identity.whatsapp, 'https://wa.me') : null;

  const shop = [
    { href: '/shop', label: 'All hijabs' },
    { href: '/shop?sort=newest', label: 'New arrivals' },
    { href: '/shop?sort=popular', label: 'Best sellers' },
    { href: '/shop?occasion=Party%20Wear', label: 'Party wear' },
    { href: '/live-promotions', label: 'Offers' }
  ];
  const help = [
    { href: '/track', label: 'Track your order' },
    { href: '/how-to-order', label: 'How to order' },
    { href: '/shipping', label: 'Delivery charge' },
    { href: '/returns', label: 'Refunds & exchange' }
  ];

  const col = 'text-[10px] font-semibold uppercase tracking-[0.3em] text-[#8A6510]';
  const link =
    'group relative inline-flex min-h-[32px] items-center text-[13px] sm:min-h-[38px] sm:text-[14px] text-[#2B2112]/80 transition-colors hover:text-[#8A6510]';

  const renderLinks = (items: { href: string; label: string }[], label: string) => (
    <nav aria-label={label} className="flex flex-col">
      {items.map((l) => (
        <Link key={l.label} href={l.href} className={link}>
          <span className="mr-0 inline-block h-px w-0 bg-[#C99A2E] transition-all duration-300 group-hover:mr-2.5 group-hover:w-4" />
          {l.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <footer className="relative overflow-hidden bg-[#FBF6E9] font-sans text-[#2B2112]">
      {/* Gold rule with a star, the way the page ends */}
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 pt-6 sm:px-6 sm:pt-10 lg:px-8">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C99A2E]/60" />
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#C99A2E]" fill="currentColor" aria-hidden>
          <path d="m12 1 2.6 6.4L21 4.5l-2.9 6.4L24 12l-5.9 1.1 2.9 6.4-6.4-2.9L12 23l-2.6-6.4L3 19.5l2.9-6.4L0 12l5.9-1.1L3 4.5l6.4 2.9Z" />
        </svg>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C99A2E]/60" />
      </div>

      {/* Welcome */}
      <div className="mx-auto grid max-w-7xl items-center gap-0 px-4 pb-7 pt-5 sm:gap-10 sm:px-6 sm:pb-12 sm:pt-10 lg:grid-cols-12 lg:gap-16 lg:px-8 lg:pb-16 lg:pt-14">
        {/* The brand mark, framed in the mihrab arch used across the shop */}
        <div className="order-first hidden justify-center sm:flex lg:order-last lg:col-span-5 lg:justify-end">
          <div className="relative">
            <div className="absolute -inset-3 rounded-t-[999px] border border-[#C99A2E]/40" />
            <div className="absolute -inset-6 rounded-t-[999px] border border-dashed border-[#C99A2E]/30" />
            <div className="relative h-[190px] w-[150px] overflow-hidden rounded-t-[999px] border-2 border-[#C99A2E] bg-[#F3ECDA] shadow-[0_24px_50px_-24px_rgba(43,33,18,0.55)] sm:h-[250px] sm:w-[196px] lg:h-[300px] lg:w-[236px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-small.jpg" alt="Falak Closet" className="h-full w-full object-cover" />
            </div>
          </div>
        </div>

        <div className="text-center lg:col-span-7 lg:text-left">
          <p className="font-[family-name:var(--font-bengali)] text-[16px] font-medium text-[#8A6510]">আসসালামু আলাইকুম</p>
          <h2 className="mx-auto mt-2 max-w-xl text-balance font-serif text-[27px] font-semibold leading-[1.1] tracking-tight sm:text-[44px] lg:mx-0 lg:text-[52px]">
            Hijabs you will love to <span className="italic text-[#8A6510]">wear.</span>
          </h2>
          <p className="mx-auto mt-2.5 max-w-md text-[13px] leading-relaxed sm:mt-4 sm:text-[14px] text-[#2B2112]/65 lg:mx-0">
            Silk, chiffon and jersey hijabs in colours for every day and every occasion. Delivered across Bangladesh, pay when it arrives.
          </p>
          <div className="mt-4 flex items-center gap-2 sm:mt-7 sm:gap-3 sm:justify-center lg:justify-start">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#2B2112] px-3 text-[10px] font-semibold uppercase tracking-[0.14em] sm:h-12 sm:flex-none sm:gap-2 sm:px-8 sm:text-[12px] sm:tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016] sm:w-auto"
              >
                Order on WhatsApp
                <span aria-hidden>↗</span>
              </a>
            )}
            {phone && (
              <a
                href={`tel:${phoneClean}`}
                className="flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full border border-[#2B2112]/25 px-3 text-[12px] font-semibold tracking-[0.08em] sm:h-12 sm:flex-none sm:px-8 sm:tracking-[0.18em] text-[#2B2112] transition-colors hover:border-[#2B2112] hover:bg-[#FBF3DF] sm:w-auto"
              >
                {phone}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Directory */}
      <div className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 sm:pb-12 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 border-t border-[#E0B04A]/40 pt-6 sm:gap-y-10 sm:pt-10 lg:grid-cols-4 lg:gap-x-10">
          <div>
            <p className={`${col} mb-1.5 sm:mb-3`}>Shop</p>
            {renderLinks(shop, 'Shop')}
          </div>
          <div>
            <p className={`${col} mb-1.5 sm:mb-3`}>Help</p>
            {renderLinks(help, 'Help')}
          </div>
          <div className="col-span-2 lg:col-span-1">
            <p className={`${col} mb-1.5 sm:mb-3`}>Visit &amp; contact</p>
            <div className="space-y-2 text-[13px] leading-snug sm:space-y-3 sm:text-[14px] text-[#2B2112]/80">
              {addresses.map((addr, index) => {
                // let label = '';
                // const l = addr.toLowerCase();
                // if (l.includes('dhaka')) label = 'Dhaka';
                // else if (l.includes('chattogram') || l.includes('ctg')) label = 'Chattogram';
                // else if (addresses.length > 1) label = `Address ${index + 1}`;
                return (
                  <p key={index}>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8A6510]">{addr}</span>
                  </p>
                );
              })}
              {email && (
                <a href={`mailto:${email}`} className="block break-all underline decoration-[#C99A2E]/60 underline-offset-4 transition-colors hover:text-[#8A6510]">
                  {email}
                </a>
              )}
            </div>
          </div>
          {socials.length > 0 && (
            <div className="col-span-2 lg:col-span-1">
              <p className={`${col} mb-1.5 sm:mb-3`}>Follow</p>
              <nav aria-label="Social" className="flex flex-wrap gap-x-6 lg:flex-col">
                {socials.map(({ href, label }) => (
                  <a key={label} href={href} target="_blank" rel="noreferrer" className={link}>
                    {label}
                    <span className="ml-1.5 text-xs text-[#C99A2E] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
                  </a>
                ))}
              </nav>
            </div>
          )}
        </div>
      </div>

      {/* Fine print */}
      <div className="bg-[#2B2112] pb-24 sm:pb-20 lg:pb-0">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-1.5 px-4 py-4 text-center text-[11px] sm:py-6 text-[#FBF6E9]/55 sm:px-6 lg:flex-row lg:justify-between lg:px-8 lg:text-left">
          <p>
            © {new Date().getFullYear()} <span className="font-semibold tracking-[0.18em] text-[#F4DE9A]">FALAK CLOSET</span>
            <span className="mx-2 text-[#E0B04A]/50">·</span>
            Cash on delivery &amp; bKash
          </p>
          <p>
            <Link href="/terms" className="hover:text-[#F4DE9A]">Terms</Link>
            <span className="mx-2 text-[#E0B04A]/50">·</span>
            <Link href="/privacy" className="hover:text-[#F4DE9A]">Privacy</Link>
            <span className="mx-2 text-[#E0B04A]/50">·</span>
            Design &amp; development by{' '}
            <a href="https://brightfuturesoft.com/?ref=falakcloset" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#E0B04A] underline-offset-2 hover:underline">
              Bright Future Soft
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
