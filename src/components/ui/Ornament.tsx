import React from 'react';
import { cn } from '@/lib/utils';

/** Eight-pointed star (khatam): two overlapped squares. */
export function Star8({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn('h-4 w-4', className)} fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12 2 22 12 12 22 2 12Z" />
      <path d="M5 5H19V19H5Z" />
    </svg>
  );
}

/** Gold hairline with a centred star, used to separate sections. */
export function Ornament({ className }: { className?: string }) {
  return (
    <div role="presentation" className={cn('ornament', className)}>
      <Star8 />
    </div>
  );
}
