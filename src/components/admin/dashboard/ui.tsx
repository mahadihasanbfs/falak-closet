'use client';

import React from 'react';
import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';
import type { DeltaInfo } from '@/lib/dashboardMetrics';

export function Delta({ info, invert = false }: { info: DeltaInfo; invert?: boolean }) {
  const Icon = info.tone === 'up' ? TrendingUp : info.tone === 'down' ? TrendingDown : Minus;
  const good = invert ? info.tone === 'down' : info.tone === 'up';
  const bad = invert ? info.tone === 'up' : info.tone === 'down';
  const color = good
    ? 'text-emerald-700 bg-emerald-50'
    : bad
    ? 'text-rose-700 bg-rose-50'
    : 'text-stone-500 bg-stone-100';
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold ${color}`}>
      <Icon className="w-3 h-3" />
      {info.label}
    </span>
  );
}

export function Spark({ values, color = '#1c1917' }: { values: number[]; color?: string }) {
  if (values.length < 2 || values.every((v) => v === 0)) {
    return <div className="h-7 border-b border-dashed border-stone-200" aria-hidden="true" />;
  }
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${26 - (v / max) * 24}`).join(' ');
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-full" aria-hidden="true">
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Panel({
  title,
  subtitle,
  icon: Icon,
  action,
  children,
  className = '',
  id
}: {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`bg-white rounded-2xl border border-stone-200 shadow-xs p-5 sm:p-6 ${className}`}>
      <header className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="font-serif font-bold text-base sm:text-lg flex items-center gap-2">
            {Icon && <Icon className="w-4 h-4 text-stone-400 shrink-0" />}
            <span className="truncate">{title}</span>
          </h3>
          {subtitle && <p className="text-xs text-stone-500 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function BarRow({
  label,
  value,
  sub,
  pct,
  color = 'bg-stone-900'
}: {
  label: string;
  value: string;
  sub?: string;
  pct: number;
  color?: string;
}) {
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold text-stone-700 truncate">{label}</span>
        <span className="font-mono font-bold text-stone-900 shrink-0">
          {value}
          {sub && <span className="text-stone-400 font-medium"> · {sub}</span>}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
    </li>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="py-8 text-center text-xs text-stone-400">{text}</p>;
}

export function Stat({
  label,
  value,
  sub,
  tone = 'text-stone-900'
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className="rounded-xl bg-stone-50 border border-stone-100 px-3.5 py-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{label}</p>
      <p className={`mt-1 font-mono text-lg font-black leading-none ${tone}`}>{value}</p>
      {sub && <p className="mt-1.5 text-[11px] text-stone-500">{sub}</p>}
    </div>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-stone-50 border border-stone-100 px-3 py-2 text-[11px] text-stone-500">
      <Info className="w-3.5 h-3.5 mt-px shrink-0 text-stone-400" />
      <span>{children}</span>
    </p>
  );
}

/** Circular score gauge, 0..100. */
export function Gauge({ score }: { score: number | null }) {
  const size = 132;
  const r = 54;
  const c = 2 * Math.PI * r;
  const val = score ?? 0;
  const color = score === null ? '#d6d3d1' : val >= 75 ? '#059669' : val >= 50 ? '#d97706' : '#dc2626';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f5f5f4" strokeWidth="12" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (val / 100) * c}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-3xl font-black leading-none" style={{ color }}>
          {score ?? '—'}
        </span>
        <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
          {score === null ? 'Not enough data' : score >= 75 ? 'Healthy' : score >= 50 ? 'Okay' : 'Needs care'}
        </span>
      </div>
    </div>
  );
}
