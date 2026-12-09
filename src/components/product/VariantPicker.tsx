'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';
import type { ProductColor } from '@/data/products';
import { formatCurrency } from '@/lib/utils';
import type { ProductSelection } from './useProductSelection';

export function StepHeading({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2B2112] text-xs font-semibold text-[#F4DE9A]">{n}</span>
      <div>
        <h3 className="text-base font-semibold leading-7 text-stone-900">{title}</h3>
        {hint && <p className="text-sm leading-relaxed text-stone-500">{hint}</p>}
      </div>
    </div>
  );
}

/**
 * Step 1: tap a color (named pills). Step 2: set how many of each size —
 * every size has a visible  −  0  +  so there is nothing to discover.
 */
export function VariantPicker({
  colors,
  focusColor,
  onFocusColor,
  selection,
  compact = false
}: {
  colors: ProductColor[];
  focusColor: string;
  onFocusColor: (name: string) => void;
  selection: ProductSelection;
  compact?: boolean;
}) {
  const sizes = selection.sizesFor(focusColor);
  const oneSize = sizes.length === 1 && /free/i.test(String(sizes[0]));
  const prices = sizes.map((s) => selection.unitPrice(focusColor, s));
  const samePrice = prices.every((p) => p === prices[0]);
  const showColors = colors.length > 1;
  const focusCount = selection.countByColor.get(focusColor.toLowerCase()) ?? 0;
  let step = 1;

  if (compact) {
    return <CompactPicker colors={colors} focusColor={focusColor} onFocusColor={onFocusColor} selection={selection} />;
  }

  return (
    <div className="space-y-10">
      {showColors && (
        <div className="space-y-4">
          <StepHeading n={step++} title="Choose a colour" hint="Tap a colour to add it to your bag. Tap more colours to add them too." />
          <div role="group" aria-label="Choose color" className="flex flex-wrap gap-2.5">
            {[...colors]
              .map((c) => ({ c, soldOut: selection.sizesFor(c.name).every((s) => (selection.stockOf(c.name, s) ?? 1) <= 0) }))
              .sort((x, y) => Number(x.soldOut) - Number(y.soldOut))
              .map(({ c, soldOut }) => {
              const active = c.name.toLowerCase() === focusColor.toLowerCase();
              const count = selection.countByColor.get(c.name.toLowerCase()) ?? 0;
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => {
                    onFocusColor(c.name);
                    // One sellable size and nothing chosen yet → one tap adds it.
                    const open = selection.sizesFor(c.name).filter((s) => (selection.stockOf(c.name, s) ?? 1) > 0);
                    if (open.length === 1 && (selection.countByColor.get(c.name.toLowerCase()) ?? 0) === 0) selection.setQty(c.name, open[0], 1);
                  }}
                  aria-pressed={active}
                  className={`inline-flex h-11 items-center gap-2.5 rounded-full border pl-2.5 pr-4 text-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 focus-visible:ring-offset-2 ${
                    active ? 'border-[#2B2112] bg-[#2B2112] text-[#F4DE9A]' : 'border-[#E0B04A]/60 bg-white text-[#2B2112] hover:border-[#C99A2E]'
                  } ${soldOut && !active ? 'opacity-50' : ''
                  }`}
                >
                  <span className={`h-6 w-6 shrink-0 rounded-full border ${active ? 'border-white/60' : 'border-black/10'}`} style={{ backgroundColor: c.hex || '#E5E7EB' }} />
                  {c.name}
                  {soldOut && <span className="text-[11px] font-medium opacity-70">Sold out</span>}
                  {count > 0 && <span className={`ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${active ? 'bg-[#F4DE9A] text-[#2B2112]' : 'bg-[#2B2112] text-[#F4DE9A]'}`}>{count}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <StepHeading
          n={step++}
          title={oneSize ? 'How many?' : `Choose size & how many${showColors ? ` — ${focusColor}` : ''}`}
          hint={oneSize ? undefined : 'Use + to add a size. Add as many sizes as you like.'}
        />

        <ul className="divide-y divide-stone-200 border-y border-stone-200">
          {sizes.map((sz) => {
            const qty = selection.qtyOf(focusColor, sz);
            const stock = selection.stockOf(focusColor, sz);
            const out = stock !== undefined && stock <= 0;
            const low = stock !== undefined && stock > 0 && stock <= 5;
            const atMax = stock !== undefined && qty >= stock;
            const price = selection.unitPrice(focusColor, sz);

            return (
              <li key={sz} className={`flex min-h-[68px] items-center justify-between gap-4 px-1 py-3 transition-colors ${qty > 0 ? 'bg-stone-50' : ''} ${out ? 'opacity-50' : ''}`}>
                <div className="min-w-0">
                  <p className={`text-base ${qty > 0 ? 'font-semibold' : 'font-medium'} text-stone-900 ${out ? 'line-through' : ''}`}>{oneSize ? 'Pieces' : `Size ${sz}`}</p>
                  <p className="mt-0.5 text-sm text-stone-500">
                    {out ? 'Sold out' : low ? <span className="text-[#9A7416]">Only {stock} left</span> : null}
                    {!out && !low && !samePrice ? formatCurrency(price) : null}
                    {!out && !low && samePrice ? formatCurrency(price) + ' each' : null}
                    {!out && low && !samePrice ? <span className="text-stone-400"> · {formatCurrency(price)}</span> : null}
                  </p>
                </div>

                {out ? (
                  <span className="pr-2 text-sm text-stone-400">Unavailable</span>
                ) : (
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => selection.setQty(focusColor, sz, qty - 1)} disabled={qty === 0} aria-label={`One less ${sz}`} className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-300 text-stone-900 transition-colors hover:border-stone-900 active:scale-90 disabled:border-stone-200 disabled:text-stone-300 disabled:cursor-not-allowed cursor-pointer">
                      <Minus className="h-4 w-4" strokeWidth={2} />
                    </button>
                    <span className={`w-10 text-center text-lg tabular-nums ${qty > 0 ? 'font-semibold text-stone-900' : 'text-stone-300'}`} aria-live="polite">
                      {qty}
                    </span>
                    <button type="button" onClick={() => selection.setQty(focusColor, sz, qty + 1)} disabled={atMax} aria-label={`One more ${sz}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-900 text-white transition-colors hover:bg-[#2B2112] active:scale-90 disabled:bg-stone-200 disabled:text-stone-400 disabled:cursor-not-allowed cursor-pointer">
                      <Plus className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {showColors && focusCount > 0 && (
          <p className="rounded-lg bg-stone-100 px-4 py-3 text-sm leading-relaxed text-stone-700">
            ✓ {focusCount} added in <strong>{focusColor}</strong>. Want another color? Choose it above and add its sizes — it all goes in one order.
          </p>
        )}
      </div>
    </div>
  );
}

/** Lines of the order, plus optional totals. */
export function SelectionSummary({ selection, onFocus, hideTotals = false }: { selection: ProductSelection; onFocus?: (color: string) => void; hideTotals?: boolean }) {
  const { lines, totalQty, subtotal, comboDiscount, total, nextTier, activeTier } = selection;

  if (lines.length === 0) {
    return <p className="rounded-lg border border-dashed border-stone-300 px-4 py-5 text-sm leading-relaxed text-stone-500">Nothing chosen yet. Use the <strong>+</strong> button next to a size to add it here.</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-stone-200 border-y border-stone-200">
        {lines.map((l) => (
          <li key={l.key} className="flex items-center gap-3 py-3">
            <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: l.hex }} aria-hidden="true" />
            <button type="button" onClick={() => onFocus?.(l.color)} className="min-w-0 flex-1 text-left cursor-pointer">
              <span className="block truncate text-sm font-medium text-stone-900">
                {l.color} · Size {l.size}
              </span>
              <span className="text-sm text-stone-500">
                {l.qty} × {formatCurrency(l.unitPrice)}
              </span>
            </button>
            <span className="text-sm font-medium tabular-nums text-stone-900">{formatCurrency(l.unitPrice * l.qty)}</span>
            <button type="button" onClick={() => selection.setQty(l.color, l.size, 0)} aria-label={`Remove ${l.color} ${l.size}`} className="-mr-1 px-2 py-2 text-sm text-stone-400 underline-offset-2 hover:text-stone-900 hover:underline cursor-pointer">
              Remove
            </button>
          </li>
        ))}
      </ul>

      {nextTier && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
          🎁 Add <strong>{nextTier.minQuantity - totalQty} more</strong> piece{nextTier.minQuantity - totalQty > 1 ? 's' : ''} and save <strong>{formatCurrency(nextTier.discountAmount)}</strong>
        </p>
      )}

      {!hideTotals && (
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between text-stone-600">
            <dt>
              Subtotal · {totalQty} piece{totalQty > 1 ? 's' : ''}
            </dt>
            <dd className="tabular-nums">{formatCurrency(subtotal)}</dd>
          </div>
          {comboDiscount > 0 && (
            <div className="flex justify-between text-[#9A7416]">
              <dt>Combo offer · {activeTier?.minQuantity}+ pieces</dt>
              <dd className="tabular-nums">−{formatCurrency(comboDiscount)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-stone-900 pt-3">
            <dt className="font-semibold text-stone-900">Total</dt>
            <dd className="font-serif text-2xl tabular-nums text-stone-900">{formatCurrency(total)}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}


/** Phone sheet: swatches with names, then one clear quantity row per size. No steps, no long hints. */
function CompactPicker({
  colors,
  focusColor,
  onFocusColor,
  selection
}: {
  colors: ProductColor[];
  focusColor: string;
  onFocusColor: (name: string) => void;
  selection: ProductSelection;
}) {
  const sizes = selection.sizesFor(focusColor);
  const oneSize = sizes.length === 1 && /free/i.test(String(sizes[0]));
  const showColors = colors.length > 1;

  return (
    <div className="space-y-6">
      {showColors && (
        <div>
          <p className="text-[13px] text-[#2B2112]/60">
            Colour: <strong className="font-semibold text-[#2B2112]">{focusColor}</strong>
          </p>
          <div role="group" aria-label="Choose colour" className="mt-3 grid grid-cols-4 gap-x-2 gap-y-4">
            {colors.map((c) => {
              const active = c.name.toLowerCase() === focusColor.toLowerCase();
              const count = selection.countByColor.get(c.name.toLowerCase()) ?? 0;
              const out = selection.sizesFor(c.name).every((sz) => (selection.stockOf(c.name, sz) ?? 1) <= 0);
              return (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onFocusColor(c.name);
                    const open = selection.sizesFor(c.name).filter((sz) => (selection.stockOf(c.name, sz) ?? 1) > 0);
                    if (open.length === 1 && count === 0) selection.setQty(c.name, open[0], 1);
                  }}
                  className={`flex flex-col items-center gap-1.5 text-center ${out ? 'opacity-40' : ''}`}
                >
                  <span className={`relative flex h-12 w-12 items-center justify-center rounded-full p-[3px] ${active ? 'ring-2 ring-[#2B2112] ring-offset-2' : 'ring-1 ring-[#E0B04A]/50'}`}>
                    <span className="block h-full w-full rounded-full border border-black/10" style={{ backgroundColor: c.hex || '#E5E7EB' }} />
                    {count > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2B2112] px-1 text-[10px] font-semibold text-[#F4DE9A]">
                        {count}
                      </span>
                    )}
                  </span>
                  <span className={`line-clamp-2 text-[11px] leading-tight ${active ? 'font-semibold text-[#2B2112]' : 'text-[#2B2112]/70'}`}>{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <p className="text-[13px] text-[#2B2112]/60">{oneSize ? 'How many?' : 'Size & how many'}</p>
        <ul className="mt-2 divide-y divide-[#EFE6CC] rounded-2xl border border-[#E6D9AE] bg-white">
          {sizes.map((sz) => {
            const qty = selection.qtyOf(focusColor, sz);
            const stock = selection.stockOf(focusColor, sz);
            const out = stock !== undefined && stock <= 0;
            const atMax = stock !== undefined && qty >= stock;
            return (
              <li key={sz} className={`flex items-center justify-between gap-3 px-4 py-3 ${out ? 'opacity-50' : ''}`}>
                <div className="min-w-0">
                  <p className="text-[14px] font-medium leading-snug text-[#2B2112]">{oneSize ? 'Pieces' : sz}</p>
                  <p className="mt-0.5 text-[12px] text-[#2B2112]/55">
                    {out ? 'Sold out' : `${formatCurrency(selection.unitPrice(focusColor, sz))} each`}
                    {!out && stock !== undefined && stock <= 5 ? <span className="text-[#8A6510]"> · only {stock} left</span> : null}
                  </p>
                </div>
                {!out && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => selection.setQty(focusColor, sz, qty - 1)} disabled={qty === 0} aria-label={`One less ${sz}`} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#2B2112]/25 active:scale-90 disabled:opacity-30">
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-9 text-center font-serif text-[20px] tabular-nums" aria-live="polite">{qty}</span>
                    <button type="button" onClick={() => selection.setQty(focusColor, sz, qty + 1)} disabled={atMax} aria-label={`One more ${sz}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A] active:scale-90 disabled:opacity-30">
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
