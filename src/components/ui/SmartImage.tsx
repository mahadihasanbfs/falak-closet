'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { CldImage } from 'next-cloudinary';
import { ImageOff } from 'lucide-react';
import { isCloudinaryUrl } from '@/lib/cloudinary';

interface SmartImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
  sizes?: string;
  priority?: boolean;
  style?: React.CSSProperties;
}

/**
 * Cloudinary srcs render via CldImage (auto format/quality by default);
 * database images (/api/images/...), local paths, Unsplash, and data URLs
 * render via next/image. DB images (/api/images/...) go through next/image
 * (AVIF/WebP, resized); data URLs are unoptimized.
 *
 * If an image cannot be loaded (deleted file, disabled Cloudinary account…) a quiet
 * placeholder is shown instead of a broken-image icon.
 */
export function SmartImage({ src, alt, width, height, fill, className, sizes, priority, style }: SmartImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  // Absolute URLs of our own DB images → relative so next/image can optimize them.
  const own = typeof src === 'string' ? src.match(/^https?:\/\/[^/]+(\/api\/images\/[a-f\d]{24})$/i) : null;
  const effectiveSrc = own ? own[1] : src;

  if (!effectiveSrc || failedSrc === effectiveSrc) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-stone-100 text-stone-300 ${fill ? 'absolute inset-0' : ''} ${className ?? ''}`}
        style={fill ? style : { width, height, ...style }}
      >
        <ImageOff className="h-1/4 w-1/4 min-h-4 min-w-4 max-h-8 max-w-8" strokeWidth={1.5} />
      </span>
    );
  }

  const onError = () => setFailedSrc(effectiveSrc);

  if (isCloudinaryUrl(effectiveSrc)) {
    return (
      <CldImage
        src={effectiveSrc}
        alt={alt}
        {...(width !== undefined ? { width } : {})}
        {...(height !== undefined ? { height } : {})}
        {...(fill ? { fill: true } : {})}
        {...(className ? { className } : {})}
        {...(sizes ? { sizes } : {})}
        {...(priority ? { priority: true } : {})}
        {...(style ? { style } : {})}
        onError={onError}
      />
    );
  }

  const isLocalApi = effectiveSrc.startsWith('/api/');
  const isDataUrl = effectiveSrc.startsWith('data:');
  // Absolute URLs from hosts not in next.config remotePatterns would make
  // next/image throw — render them as-is instead of crashing the page.
  const isUnknownRemote = /^https?:\/\//i.test(effectiveSrc) && !/^https:\/\/(images\.unsplash\.com|res\.cloudinary\.com)\//i.test(effectiveSrc);

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      {...(width !== undefined ? { width } : {})}
      {...(height !== undefined ? { height } : {})}
      {...(fill ? { fill: true } : {})}
      {...(className ? { className } : {})}
      {...(sizes ? { sizes } : {})}
      {...(priority ? { priority: true } : {})}
      {...(style ? { style } : {})}
      unoptimized={isDataUrl || isUnknownRemote || (isLocalApi && !effectiveSrc.startsWith('/api/images/'))}
      onError={onError}
    />
  );
}
