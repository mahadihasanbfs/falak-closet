'use client';

import React, { useState } from 'react';
import Link from 'next/link';

interface LogoProps {
  variant?: 'full' | 'icon' | 'badge' | 'transparent' | 'normal';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  transparent?: boolean;
  href?: string;
  className?: string;
}

export function Logo({
  variant = 'full',
  size = 'md',
  transparent = true,
  href = '/',
  className = ''
}: LogoProps) {
  const [imgError, setImgError] = useState(false);

  // Use transparent logo for badge/transparent variants, main logo otherwise
  const isTransparent = variant === 'transparent' || (transparent && variant !== 'normal' && variant !== 'full');
  const logoSrc = isTransparent ? '/transparent_logo.png' : '/logo-small.jpg';

  const sizeMap = {
    sm: 'h-8 sm:h-9 max-w-[140px]',
    md: 'h-10 sm:h-12 max-w-[180px]',
    lg: 'h-12 sm:h-16 max-w-[220px]',
    xl: 'h-16 sm:h-24 max-w-[280px]'
  };

  const currentHeight = sizeMap[size] || sizeMap.md;

  const logoImage = (
    <div className="relative inline-flex items-center shrink-0">
      <img
        src={imgError ? '/apple-touch-icon.png' : logoSrc}
        alt="Falak Closet Logo"
        className={`${currentHeight}  rounded-lg w-auto object-contain transition-transform duration-300 group-hover:scale-105`}
        onError={() => setImgError(true)}
      />
    </div>
  );

  if (variant === 'badge') {
    return (
      <Link
        href={href}
        className={`inline-flex items-center gap-2 px-3 py-1.5 bg-[#FFF9EA] border border-[#E0B04A]/60 rounded-2xl shadow-xs ${className}`}
      >
        {logoImage}
      </Link>
    );
  }

  return (
    <Link href={href} className={`group inline-flex items-center cursor-pointer ${className}`}>
      {logoImage}
      <span className="ml-3.5 mr-1 h-8 w-px bg-[#E0B04A]" aria-hidden />
      <span className="ml-3.5 flex flex-col font-serif leading-none text-[#2B2112]">
        <span className="text-[20px] sm:text-[23px] font-semibold uppercase tracking-[0.2em]">Falak</span>
        <span className="mt-1 text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.5em] text-[#9A7416]">Closet</span>
      </span>
    </Link>
  );
}
