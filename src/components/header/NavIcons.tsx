import React from 'react';

type IconProps = { className?: string; strokeWidth?: number };

const GOLD = '#C99A2E';

function Base({ className, strokeWidth = 1.5, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** House whose doorway is a mihrab arch, with a small gold star above it. */
export function HomeIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9.5" />
      <path d="M9.5 20.5v-4.2a2.5 2.5 0 0 1 5 0v4.2" />
      <circle cx="12" cy="9.6" r="0.9" fill={GOLD} stroke="none" />
    </Base>
  );
}

/** Four tiles; one is a gold-accented eight-point diamond. */
export function ShopIcon(p: IconProps) {
  return (
    <Base {...p}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <path d="M17 13.2l3.8 3.8-3.8 3.8-3.8-3.8z" stroke={GOLD} />
    </Base>
  );
}

/** Shopping bag with a gold crescent handle accent. */
export function BagIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M5.5 8h13l-.9 11a1.5 1.5 0 0 1-1.5 1.4H7.9A1.5 1.5 0 0 1 6.4 19z" />
      <path d="M9 8V6.8a3 3 0 0 1 6 0V8" stroke={GOLD} />
    </Base>
  );
}

/** Person with a soft gold halo arc over the head. */
export function UserIcon(p: IconProps) {
  return (
    <Base {...p}>
      <circle cx="12" cy="8.5" r="3.4" />
      <path d="M5 20c.6-3.6 3.3-5.6 7-5.6s6.4 2 7 5.6" />
      <path d="M7.6 5.6A5.8 5.8 0 0 1 12 3.2" stroke={GOLD} />
    </Base>
  );
}
