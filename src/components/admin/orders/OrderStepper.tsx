'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { STAGES, stageIndex } from '@/lib/orderFlow';

/** Placed → Confirmed → Preparing → Shipped → Delivered. `compact` = dots only (for table rows). */
export function OrderStepper({ status, compact = false }: { status: string; compact?: boolean }) {
  const idx = stageIndex(status);

  if (idx < 0) {
    return compact ? null : (
      <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
        This order is <span className="uppercase">{status}</span> — it left the normal delivery flow.
      </p>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-1" role="img" aria-label={`Stage ${idx + 1} of ${STAGES.length}: ${STAGES[idx]}`}>
        {STAGES.map((s, i) => (
          <span key={s} title={s} className={`h-1.5 flex-1 rounded-full ${i < idx ? 'bg-emerald-400' : i === idx ? (idx === STAGES.length - 1 ? 'bg-emerald-500' : 'bg-[#9B050B]') : 'bg-stone-200'}`} />
        ))}
      </div>
    );
  }

  return (
    <ol className="flex items-start" aria-label="Order progress">
      {STAGES.map((s, i) => {
        const done = i < idx || (i === idx && idx === STAGES.length - 1);
        const current = i === idx && !done;
        return (
          <li key={s} className="relative flex-1 min-w-0">
            {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${i <= idx ? 'bg-emerald-400' : 'bg-stone-200'}`} />}
            <div className="relative z-10 flex flex-col items-center gap-1.5">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-black ${done ? 'border-emerald-500 bg-emerald-500 text-white' : current ? 'border-[#9B050B] bg-white text-[#9B050B] ring-4 ring-[#9B050B]/10' : 'border-stone-300 bg-white text-stone-400'}`}>
                {done ? <Check className="w-4 h-4" /> : i + 1}
              </span>
              <span className={`text-[11px] font-bold ${current ? 'text-[#9B050B]' : done ? 'text-stone-700' : 'text-stone-400'}`}>{s}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
