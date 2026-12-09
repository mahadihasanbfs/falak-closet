'use client';

import React from 'react';
import { AlertTriangle, Banknote, Check, CreditCard, Loader2, MapPin, Minus, Pause, Plus, Search, ShoppingBag, Smartphone, Trash2, Truck, UserPlus, X } from 'lucide-react';
import { parseAddressLocation } from '@/lib/shipping/addressParser';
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
  /** true once the cashier picked the delivery charge by hand (stops auto-detect) */
  feeManual: boolean;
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
  savingCustomer,
  onAddCustomer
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
  onAddCustomer: (d: { name: string; phone: string; email: string; district: string; address: string }) => Promise<string | null>;
}) {
  const delivery = form.mode === 'delivery';
  const payOptions = PAYMENTS.filter((p) => (p.deliveryOnly ? delivery : true));
  const cash = form.pay === 'cash';
  const change = cash ? (form.tendered > 0 ? form.tendered : totals.total) - totals.total : 0;
  const short = cash && form.tendered > 0 && form.tendered < totals.total;
  const [addOpen, setAddOpen] = React.useState(false);
  const loc = React.useMemo(() => parseAddressLocation(delivery ? form.address : ''), [delivery, form.address]);
  const [dlg, setDlg] = React.useState({ name: '', phone: '', email: '', district: 'Dhaka', address: '' });
  const [dlgErr, setDlgErr] = React.useState<string | null>(null);
  const [dlgSaving, setDlgSaving] = React.useState(false);
  const submitDlg = async (e: React.FormEvent) => {
    e.preventDefault();
    setDlgErr(null);
    setDlgSaving(true);
    const err = await onAddCustomer(dlg);
    setDlgSaving(false);
    if (err) return setDlgErr(err);
    setAddOpen(false);
    setDlg({ name: '', phone: '', email: '', district: 'Dhaka', address: '' });
  };
  const payIcon = { cash: Banknote, card: CreditCard, bkash: Smartphone, cod: Truck } as const;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4">
        <div className="min-w-0">
          <h3 className="font-serif text-xl font-bold text-stone-900">Order List</h3>
          <p className="truncate text-xs text-stone-500">Transaction ID: <span className="font-mono">#{ticketId}</span></p>
        </div>
        {showClose && onClose && (
          <button onClick={onClose} aria-label="Back to products" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-white lg:hidden cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* ── Customer ── */}
        <section aria-label="Customer" className="border-b border-stone-200 bg-stone-50/60 px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-stone-900">Customer</p>
            {!linked && (
              <button type="button" onClick={() => { setDlgErr(null); setAddOpen(true); }} className="flex h-8 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-xs font-semibold text-white hover:bg-[#9B050B] cursor-pointer">
                <UserPlus className="h-3.5 w-3.5" />
                Add customer
              </button>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-stone-400">{delivery ? <span className="text-rose-600">Name, phone &amp; address required for delivery</span> : 'Optional — leave as walk-in'}</p>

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
                  <button onClick={onSaveCustomer} disabled={savingCustomer || !form.name.trim()} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-sm font-medium text-stone-800 hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer">
                    {savingCustomer ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Save customer
                  </button>
                  <p className="text-[11px] text-stone-400">Saved automatically when you charge the sale too.</p>
                </div>
              ) : (
                null
              )}
            </div>
          )}
        </section>

        {/* ── Items ── */}
        <section aria-label="Items" className="px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white">Product added: {totals.pieces}</span>
            <button onClick={onClear} disabled={lines.length === 0} className="flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-35 cursor-pointer">
              <Trash2 className="h-3.5 w-3.5" /> Clear all
            </button>
          </div>
          <p className={`${eyebrow} mt-4`}>Products</p>

          {lines.length === 0 ? (
            <div className="py-6 text-center">
              <ShoppingBag className="mx-auto h-6 w-6 text-stone-300" strokeWidth={1.25} />
              <p className="mt-2 text-sm text-stone-500">Tap a product or scan a SKU.</p>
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

        {/* ── Delivery details ── */}
        {delivery && (
          <section aria-label="Delivery details" className="space-y-3 border-t border-stone-200 px-5 py-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-stone-900">
              <MapPin className="h-4 w-4 text-[#9B050B]" /> Delivery location
            </p>
            <textarea
              aria-label="Delivery address"
              rows={2}
              value={form.address}
              onChange={(e) => {
                const address = e.target.value;
                const l = parseAddressLocation(address);
                // Auto-pick district + delivery charge until the cashier overrides it.
                if (!form.feeManual && l.isRecognized) {
                  setForm({ address, district: l.districtNameEn || form.district, feeId: l.tier === 'dhaka_core' ? 'inside' : l.tier === 'dhaka_subarea' ? 'sub' : 'outside' });
                } else setForm({ address });
              }}
              placeholder="House, road, area, thana, district"
              className="w-full resize-none rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder-stone-400 transition-colors focus:border-stone-900 focus:outline-none sm:text-sm"
            />
            {form.address.trim().length >= 3 &&
              (loc.isRecognized ? (
                <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {[loc.thanaNameEn, loc.districtNameEn, loc.divisionNameEn].filter((v, i, arr) => v && arr.indexOf(v) === i).join(', ')} —{' '}
                    {loc.tier === 'dhaka_core' ? 'Inside Dhaka' : loc.tier === 'dhaka_subarea' ? 'Dhaka sub-area' : 'Outside Dhaka'}
                  </span>
                </p>
              ) : (
                <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Area not recognised — add thana / district, or pick the delivery charge below.
                </p>
              ))}
            <select aria-label="District" value={form.district} onChange={(e) => setForm({ district: e.target.value })} className={`${input} cursor-pointer`}>
              {(DISTRICTS.includes(form.district) ? DISTRICTS : [form.district, ...DISTRICTS]).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <div>
              <p className="mb-1.5 flex items-center justify-between text-xs font-medium text-stone-600">
                <span>Delivery charge</span>
                <span className="font-mono font-semibold text-stone-900">{deliveryFee === 0 ? 'Free' : formatCurrency(deliveryFee)}</span>
              </p>
              <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Delivery charge">
                {([...DELIVERY_PRESETS.map((d) => ({ id: d.id as string, label: d.label.replace('Dhaka sub-area', 'Sub-area').replace('Inside Dhaka', 'Inside').replace('Outside Dhaka', 'Outside'), fee: `৳${d.fee}` })), { id: 'custom', label: 'Custom', fee: '…' }]).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={form.feeId === d.id}
                    onClick={() => setForm({ feeId: d.id, feeManual: true })}
                    className={`flex h-12 flex-col items-center justify-center rounded-xl border text-[11px] font-semibold leading-tight transition-all cursor-pointer ${form.feeId === d.id ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-900'}`}
                  >
                    <span>{d.label}</span>
                    <span className="font-mono opacity-80">{d.fee}</span>
                  </button>
                ))}
              </div>
            </div>
            {form.feeId === 'custom' && (
              <input value={form.customFee || ''} onChange={(e) => setForm({ customFee: Number(e.target.value.replace(/\D/g, '')) || 0 })} inputMode="numeric" placeholder="Custom delivery charge ৳" aria-label="Custom delivery charge" className={`${input} font-mono`} />
            )}
            {form.pay === 'cod' && (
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
        )}

        {/* ── Discount / shipping / payment ── */}
        <section aria-label="Payment" className="space-y-4 border-t border-stone-200 px-5 py-4">
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label htmlFor="pos-discount" className="mb-1.5 flex items-center justify-between text-xs font-medium text-stone-600">
                <span>Discount</span>
                <span className="flex overflow-hidden rounded-md border border-stone-200">
                  {(['amount', 'percent'] as const).map((m) => (
                    <button key={m} type="button" onClick={() => setForm({ discountMode: m })} aria-pressed={form.discountMode === m} className={`h-6 w-7 text-xs font-semibold cursor-pointer ${form.discountMode === m ? 'bg-stone-900 text-white' : 'text-stone-500 hover:bg-stone-50'}`}>
                      {m === 'amount' ? '৳' : '%'}
                    </button>
                  ))}
                </span>
              </label>
              <input id="pos-discount" value={form.discountValue || ''} onChange={(e) => setForm({ discountValue: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} inputMode="decimal" placeholder="Discount" aria-label="Discount value" className={`${input} font-mono`} />
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-stone-900">Payment Method</p>
            <div className={`grid gap-2 ${payOptions.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {payOptions.map((p) => {
                const Icon = payIcon[p.id];
                const on = form.pay === p.id;
                return (
                  <button key={p.id} type="button" onClick={() => setForm({ pay: p.id })} aria-pressed={on} className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${on ? 'border-stone-900 bg-stone-900 text-white shadow-sm' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-900'}`}>
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {cash && totals.total > 0 && (
            <div className="space-y-2">
              <input id="pos-tendered" value={form.tendered || ''} onChange={(e) => setForm({ tendered: Number(e.target.value.replace(/\D/g, '')) || 0 })} inputMode="numeric" placeholder={`Amount received (${totals.total})`} aria-label="Cash received" className={`${input} font-mono`} />
              <div className="flex flex-wrap items-center gap-1.5">
                <button onClick={() => setForm({ tendered: totals.total })} className="h-8 rounded-full border border-stone-200 px-3 text-xs font-medium text-stone-600 hover:border-stone-900 cursor-pointer">Exact</button>
                {cashSuggestions(totals.total).map((n) => (
                  <button key={n} onClick={() => setForm({ tendered: n })} className="h-8 rounded-full border border-stone-200 px-3 font-mono text-xs font-medium text-stone-600 hover:border-stone-900 cursor-pointer">
                    {n.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
              <p className={`text-sm font-semibold ${short ? 'text-rose-600' : 'text-stone-700'}`}>
                {short ? 'Short by: ' : 'Return Amount: '}
                <span className="font-mono">{formatCurrency(short ? totals.total - form.tendered : Math.max(0, change))}</span>
              </p>
            </div>
          )}

        </section>
      </div>

      {/* ── Total + actions: pinned to the bottom ── */}
      <div className="space-y-3 border-t border-stone-200 bg-white px-5 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-0.5 text-xs text-stone-500">
            <p>
              {totals.pieces} item{totals.pieces === 1 ? '' : 's'} · {formatCurrency(totals.subtotal)}
            </p>
            {totals.discount > 0 && <p className="text-emerald-700">Discount −{formatCurrency(totals.discount)}</p>}
            {delivery && totals.pieces > 0 && <p>Delivery {deliveryFee === 0 ? 'free' : formatCurrency(deliveryFee)}</p>}
          </div>
          <p className="font-serif text-3xl font-bold leading-none tabular-nums text-stone-900">{formatCurrency(totals.pieces === 0 ? 0 : totals.total)}</p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
            {error}
          </p>
        )}

        <div className="grid grid-cols-[1fr_1fr_1.5fr] gap-2">
          <button onClick={onHold} disabled={lines.length === 0} title="Hold this ticket (F4)" className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-stone-900 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-35 cursor-pointer">
            <Pause className="h-4 w-4" /> Hold
          </button>
          <button onClick={onClear} disabled={lines.length === 0} title="Void this ticket" className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-35 cursor-pointer">
            <Trash2 className="h-4 w-4" /> Void
          </button>
          <button
            onClick={onCharge}
            disabled={submitting || disabledReason !== null}
            title="Payment (F8)"
            className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-[#9B050B] text-sm font-semibold text-white transition-colors hover:bg-[#800409] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}
            {submitting ? 'Saving…' : disabledReason ?? 'Payment'}
          </button>
        </div>
      </div>
      {addOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="Add customer" onClick={() => setAddOpen(false)}>
          <form onSubmit={submitDlg} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h4 className="font-serif text-xl font-bold text-stone-900">Add Customer</h4>
              <button type="button" onClick={() => setAddOpen(false)} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3.5">
              <label className="block text-sm font-medium text-stone-700">
                Name *
                <input required autoFocus value={dlg.name} onChange={(e) => setDlg({ ...dlg, name: e.target.value })} placeholder="Customer name" className={`${input} mt-1.5`} />
              </label>
              <label className="block text-sm font-medium text-stone-700">
                Phone *
                <input required inputMode="tel" value={dlg.phone} onChange={(e) => setDlg({ ...dlg, phone: e.target.value })} placeholder="01XXXXXXXXX" className={`${input} mt-1.5 font-mono`} />
              </label>
              <label className="block text-sm font-medium text-stone-700">
                Email
                <input type="email" value={dlg.email} onChange={(e) => setDlg({ ...dlg, email: e.target.value })} placeholder="Email address (optional)" className={`${input} mt-1.5`} />
              </label>
              <div className="grid grid-cols-5 gap-2">
                <label className="col-span-2 block text-sm font-medium text-stone-700">
                  District
                  <select value={dlg.district} onChange={(e) => setDlg({ ...dlg, district: e.target.value })} className={`${input} mt-1.5 cursor-pointer`}>
                    {DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-3 block text-sm font-medium text-stone-700">
                  Address
                  <input value={dlg.address} onChange={(e) => setDlg({ ...dlg, address: e.target.value })} placeholder="House, road, area" className={`${input} mt-1.5`} />
                </label>
              </div>
            </div>
            {dlgErr && (
              <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
                {dlgErr}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setAddOpen(false)} className="h-11 rounded-xl border border-stone-300 px-5 text-sm font-medium text-stone-700 hover:border-stone-900 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={dlgSaving} className="flex h-11 items-center gap-2 rounded-xl bg-[#9B050B] px-6 text-sm font-semibold text-white hover:bg-[#800409] disabled:opacity-50 cursor-pointer">
                {dlgSaving && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
