'use client';

import React from 'react';
import { AlertTriangle, Check, Loader2, Minus, Plus, Receipt, Search, ShoppingBag, UserPlus, X } from 'lucide-react';
import { SmartImage } from '@/components/ui/SmartImage';
import { formatCurrency, getProductVariationColorHex, getProductVariationImage } from '@/lib/utils';
import {
  DELIVERY_PRESETS,
  DISTRICTS,
  PAYMENTS,
  cashSuggestions,
  unitPrice,
  type DiscountMode,
  type PayMethod,
  type SaleMode,
  type TicketLine,
  type Totals
} from './posModel';

export interface TicketForm {
  mode: SaleMode;
  name: string;
  phone: string;
  district: string;
  address: string;
  discountMode: DiscountMode;
  discountValue: number;
  feeId: string;
  customFee: number;
  pay: PayMethod;
  tendered: number;
  status: 'Processing' | 'Pending' | 'Confirmed';
}

export interface CustomerHit {
  name: string;
  phone: string;
  district: string;
  address: string;
  totalOrders: number;
  totalSpent: number;
  userBlocked: boolean;
}

const input = 'h-11 w-full rounded-xl border border-stone-200 bg-white px-3.5 text-base text-stone-900 placeholder-stone-400 transition-colors focus:border-stone-900 focus:outline-none sm:text-sm';
const eyebrow = 'text-[11px] font-medium uppercase tracking-[0.14em] text-stone-400';

function CustomerChips({ c }: { c: CustomerHit }) {
  const vip = c.totalSpent > 10000 || c.totalOrders >= 2;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1.5">
      {c.userBlocked && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">Blocked</span>}
      {c.totalOrders === 0 ? (
        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">New customer</span>
      ) : (
        <>
          {vip && !c.userBlocked && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">VIP</span>}
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            Returning · {c.totalOrders} order{c.totalOrders === 1 ? '' : 's'}
          </span>
          <span className="font-mono text-[11px] text-stone-500">{formatCurrency(c.totalSpent)}</span>
        </>
      )}
    </span>
  );
}

export function TicketPane({
  ticketId,
  lines,
  form,
  setForm,
  totals,
  deliveryFee,
  stockOf,
  onQty,
  onRemove,
  onClear,
  onHold,
  onCharge,
  onClose,
  submitting,
  error,
  disabledReason,
  showClose,
  query,
  onQuery,
  linked,
  onUnlink,
  suggestions,
  searching,
  onPickCustomer,
  isNewCustomer,
  onSaveCustomer,
  savingCustomer
}: {
  ticketId: string;
  lines: TicketLine[];
  form: TicketForm;
  setForm: (patch: Partial<TicketForm>) => void;
  totals: Totals;
  deliveryFee: number;
  stockOf: (l: TicketLine) => number | undefined;
  onQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onClear: () => void;
  onHold: () => void;
  onCharge: () => void;
  onClose?: () => void;
  submitting: boolean;
  error: string | null;
  disabledReason: string | null;
  showClose?: boolean;
  query: string;
  onQuery: (v: string) => void;
  linked: CustomerHit | null;
  onUnlink: () => void;
  suggestions: CustomerHit[];
  searching: boolean;
  onPickCustomer: (c: CustomerHit) => void;
  isNewCustomer: boolean;
  onSaveCustomer: () => void;
  savingCustomer: boolean;
}) {
  const delivery = form.mode === 'delivery';
  const payOptions = PAYMENTS.filter((p) => (p.deliveryOnly ? delivery : true));
  const cash = form.pay === 'cash';
  const change = cash ? (form.tendered > 0 ? form.tendered : totals.total) - totals.total : 0;
  const short = cash && form.tendered > 0 && form.tendered < totals.total;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-5 py-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-stone-900">Ticket</h3>
          <p className="truncate font-mono text-xs text-stone-400">#{ticketId}</p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={onHold} disabled={lines.length === 0} title="Hold this ticket (F4)" className="h-9 rounded-lg px-3 text-sm font-medium text-stone-600 hover:bg-stone-100 disabled:opacity-35 cursor-pointer">
            Hold
          </button>
          <button onClick={onClear} disabled={lines.length === 0} title="Clear ticket" className="h-9 rounded-lg px-3 text-sm font-medium text-stone-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 cursor-pointer">
            Clear
          </button>
          {showClose && onClose && (
            <button onClick={onClose} aria-label="Back to products" className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg bg-stone-900 text-white lg:hidden cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* ── Customer ── */}
        <section aria-label="Customer" className="border-b border-stone-200 px-5 py-4">
          <p className={eyebrow}>Customer {!delivery && <span className="normal-case tracking-normal">· optional</span>}</p>

          {linked ? (
            <div className="mt-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-900 text-sm font-semibold text-white">{(linked.name || '?').trim().charAt(0).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-stone-900">{linked.name}</p>
                  <p className="font-mono text-xs text-stone-500">{linked.phone}</p>
                  <CustomerChips c={linked} />
                </div>
                <button onClick={onUnlink} className="shrink-0 px-1 py-1 text-xs text-stone-500 underline underline-offset-2 hover:text-stone-900 cursor-pointer">
                  Change
                </button>
              </div>
              {linked.userBlocked && (
                <p className="mt-3 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0" /> Blocked in your security list.
                </p>
              )}
              {delivery && (
                <div className="mt-3 grid grid-cols-5 gap-2">
                  <select aria-label="District" value={form.district} onChange={(e) => setForm({ district: e.target.value })} className={`${input} col-span-2 cursor-pointer`}>
                    {DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input aria-label="Delivery address" value={form.address} onChange={(e) => setForm({ address: e.target.value })} placeholder="House, road, area" className={`${input} col-span-3`} />
                </div>
              )}
            </div>
          ) : (
            <div className="mt-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  value={query}
                  onChange={(e) => onQuery(e.target.value)}
                  inputMode="search"
                  autoComplete="off"
                  aria-label="Find customer by phone or name"
                  placeholder="Phone or name — existing customers appear"
                  className={`${input} pl-10 pr-10`}
                />
                {searching && <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-stone-400" />}
                {suggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl">
                    {suggestions.map((c) => (
                      <li key={c.phone}>
                        <button type="button" onClick={() => onPickCustomer(c)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-stone-50 cursor-pointer">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-700">{(c.name || '?').trim().charAt(0).toUpperCase()}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-stone-900">{c.name}</span>
                            <span className="font-mono text-xs text-stone-500">{c.phone}</span>
                          </span>
                          <span className="shrink-0 text-right text-[11px] text-stone-500">
                            {c.totalOrders} order{c.totalOrders === 1 ? '' : 's'}
                            {c.userBlocked && <span className="block font-semibold text-rose-600">Blocked</span>}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {isNewCustomer ? (
                <div className="mt-3 space-y-2.5 rounded-xl bg-stone-50 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
                    <UserPlus className="h-3.5 w-3.5" /> New customer — <span className="font-mono">{form.phone.trim()}</span>
                  </p>
                  <input aria-label="Customer name" value={form.name} onChange={(e) => setForm({ name: e.target.value })} placeholder={delivery ? 'Customer name *' : 'Name (optional)'} className={input} />
                  {delivery && (
                    <div className="grid grid-cols-5 gap-2">
                      <select aria-label="District" value={form.district} onChange={(e) => setForm({ district: e.target.value })} className={`${input} col-span-2 cursor-pointer`}>
                        {DISTRICTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      <input aria-label="Delivery address" value={form.address} onChange={(e) => setForm({ address: e.target.value })} placeholder="House, road, area *" className={`${input} col-span-3`} />
                    </div>
                  )}
                  <button onClick={onSaveCustomer} disabled={savingCustomer || !form.name.trim()} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-sm font-medium text-stone-800 hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer">
                    {savingCustomer ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Save customer
                  </button>
                  <p className="text-[11px] text-stone-400">Saved automatically when you charge the sale too.</p>
                </div>
              ) : (
                query.trim().length === 0 && <p className="mt-2 text-xs text-stone-400">Leave empty for a walk-in sale.</p>
              )}
            </div>
          )}
        </section>

        {/* ── Items ── */}
        <section aria-label="Items" className="px-5 py-4">
          <p className={`${eyebrow} flex items-center justify-between`}>
            <span>Items</span>
            <span className="font-mono normal-case tracking-normal">{totals.pieces} pc</span>
          </p>

          {lines.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingBag className="mx-auto h-7 w-7 text-stone-300" strokeWidth={1.25} />
              <p className="mt-3 text-sm text-stone-500">Tap a product or scan a SKU.</p>
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-stone-100">
              {lines.map((l) => {
                const stock = stockOf(l);
                const atMax = stock !== undefined && l.qty >= stock;
                const hex = getProductVariationColorHex(l.product, l.color);
                return (
                  <li key={l.key} className="flex gap-3 py-3.5">
                    <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                      <SmartImage src={getProductVariationImage(l.product, l.color)} alt={l.product.name} fill sizes="44px" className="object-cover" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="line-clamp-2 text-sm font-medium leading-snug text-stone-900">{l.product.name}</p>
                        <p className="shrink-0 font-mono text-sm font-semibold text-stone-900">{formatCurrency(unitPrice(l) * l.qty)}</p>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                        {hex && <span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: hex }} />}
                        {l.color} · {l.size} · {formatCurrency(unitPrice(l))}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center rounded-full border border-stone-200">
                          <button onClick={() => onQty(l.key, -1)} aria-label="One less" className="flex h-9 w-9 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100 active:scale-90 cursor-pointer">
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-7 text-center font-mono text-sm font-semibold">{l.qty}</span>
                          <button onClick={() => onQty(l.key, 1)} disabled={atMax} aria-label="One more" className="flex h-9 w-9 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100 active:scale-90 disabled:opacity-30 cursor-pointer">
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <button onClick={() => onRemove(l.key)} className="px-1 text-xs text-stone-400 underline-offset-2 hover:text-rose-600 hover:underline cursor-pointer">
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ── Payment (scrolls with the ticket, so it never hides the items) ── */}
        <section aria-label="Payment" className="space-y-3.5 border-t border-stone-200 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-stone-600">Discount</span>
          <div className="flex items-center gap-2">
            <div className="flex overflow-hidden rounded-lg border border-stone-200">
              {(['amount', 'percent'] as const).map((m) => (
                <button key={m} onClick={() => setForm({ discountMode: m })} aria-pressed={form.discountMode === m} className={`h-10 w-10 text-sm font-semibold cursor-pointer ${form.discountMode === m ? 'bg-stone-900 text-white' : 'text-stone-500 hover:bg-stone-50'}`}>
                  {m === 'amount' ? '৳' : '%'}
                </button>
              ))}
            </div>
            <input
              value={form.discountValue || ''}
              onChange={(e) => setForm({ discountValue: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })}
              inputMode="decimal"
              placeholder="0"
              aria-label="Discount value"
              className={`${input} h-10 w-24 text-right font-mono`}
            />
          </div>
        </div>

        {delivery && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-stone-600">Delivery</span>
            <div className="flex items-center gap-2">
              <select
                aria-label="Delivery charge"
                value={form.feeId}
                onChange={(e) => setForm({ feeId: e.target.value })}
                className={`${input} h-10 w-auto min-w-[10.5rem] cursor-pointer`}
              >
                {DELIVERY_PRESETS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label} · ৳{d.fee}
                  </option>
                ))}
                <option value="custom">Custom…</option>
              </select>
              {form.feeId === 'custom' && <input value={form.customFee || ''} onChange={(e) => setForm({ customFee: Number(e.target.value.replace(/\D/g, '')) || 0 })} inputMode="numeric" placeholder="৳" aria-label="Custom delivery charge" className={`${input} h-10 w-20 text-right font-mono`} />}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 text-sm text-stone-600">Payment</p>
          <div className={`grid gap-1.5 rounded-xl bg-stone-100 p-1 ${payOptions.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
            {payOptions.map((p) => (
              <button key={p.id} onClick={() => setForm({ pay: p.id })} aria-pressed={form.pay === p.id} className={`h-10 rounded-lg px-1 text-xs font-semibold leading-tight transition-all cursor-pointer ${form.pay === p.id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {cash && totals.total > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="pos-tendered" className="text-sm text-stone-600">Cash received</label>
              <input id="pos-tendered" value={form.tendered || ''} onChange={(e) => setForm({ tendered: Number(e.target.value.replace(/\D/g, '')) || 0 })} inputMode="numeric" placeholder={String(totals.total)} className={`${input} h-10 w-32 text-right font-mono`} />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button onClick={() => setForm({ tendered: totals.total })} className="h-8 rounded-full border border-stone-200 px-3 text-xs font-medium text-stone-600 hover:border-stone-900 cursor-pointer">Exact</button>
              {cashSuggestions(totals.total).map((n) => (
                <button key={n} onClick={() => setForm({ tendered: n })} className="h-8 rounded-full border border-stone-200 px-3 font-mono text-xs font-medium text-stone-600 hover:border-stone-900 cursor-pointer">
                  {n.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
            {form.tendered > 0 && (
              <p className={`flex justify-between text-sm font-semibold ${short ? 'text-rose-600' : 'text-emerald-700'}`}>
                <span>{short ? 'Short by' : 'Change'}</span>
                <span className="font-mono">{formatCurrency(Math.abs(short ? totals.total - form.tendered : Math.max(0, change)))}</span>
              </p>
            )}
          </div>
        )}

        {delivery && form.pay === 'cod' && (
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="pos-status" className="text-sm text-stone-600">Order status</label>
            <select id="pos-status" value={form.status} onChange={(e) => setForm({ status: e.target.value as TicketForm['status'] })} className={`${input} h-10 w-auto cursor-pointer`}>
              <option value="Processing">Processing</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
        )}

        </section>
      </div>

      {/* ── Total + charge: the only thing pinned to the bottom ── */}
      <div className="space-y-3 border-t border-stone-200 bg-white px-5 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-0.5 text-xs text-stone-500">
            <p>
              {totals.pieces} item{totals.pieces === 1 ? '' : 's'} · {formatCurrency(totals.subtotal)}
            </p>
            {totals.discount > 0 && <p className="text-emerald-700">Discount −{formatCurrency(totals.discount)}</p>}
            {delivery && <p>Delivery {deliveryFee === 0 ? 'free' : formatCurrency(deliveryFee)}</p>}
          </div>
          <p className="font-serif text-3xl font-bold leading-none tabular-nums text-stone-900">{formatCurrency(totals.total)}</p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
            {error}
          </p>
        )}

        <button
          onClick={onCharge}
          disabled={submitting || disabledReason !== null}
          title="Charge (F8)"
          className="flex h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-[#9B050B] text-base font-semibold text-white transition-colors hover:bg-[#800409] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 cursor-pointer"
        >
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Receipt className="h-5 w-5" />}
          {submitting ? 'Saving order…' : disabledReason ?? `Charge ${formatCurrency(totals.total)}`}
        </button>
      </div>
    </div>
  );
}
