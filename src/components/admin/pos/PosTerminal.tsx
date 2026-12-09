'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Pause, ShoppingBag, Truck, X } from 'lucide-react';
import type { Product } from '@/data/products';
import type { OrderRecord } from '@/context/CartContext';
import { formatCurrency } from '@/lib/utils';
import { parseAddressLocation } from '@/lib/shipping/addressParser';
import { CatalogPane } from './CatalogPane';
import { TicketPane, type CustomerHit, type TicketForm } from './TicketPane';
import { VariantSheet } from './VariantSheet';
import { HeldDrawer } from './HeldDrawer';
import {
  DELIVERY_PRESETS,
  MAX_LINE_QTY,
  PAYMENTS,
  buildOptions,
  cleanPhone,
  computeTotals,
  isSingleOption,
  isValidBdPhone,
  lineKey,
  loadHeld,
  newTicketId,
  saveHeld,
  stockFor,
  type HeldTicket,
  type TicketLine
} from './posModel';

interface PosTerminalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (order: OrderRecord) => void;
  productsList?: Product[];
}

const BLANK_FORM: TicketForm = {
  mode: 'delivery',
  name: '',
  phone: '',
  district: 'Dhaka',
  address: '',
  discountMode: 'amount',
  discountValue: 0,
  feeId: 'inside',
  customFee: 0,
  pay: 'cod',
  tendered: 0,
  status: 'Processing',
  feeManual: false
};

const STAY_KEY = 'falak:pos-stay-open';

export function PosTerminal({ isOpen, onClose, onOrderCreated, productsList = [] }: PosTerminalProps) {
  const [lines, setLines] = useState<TicketLine[]>([]);
  const [form, setFormState] = useState<TicketForm>(BLANK_FORM);
  const [ticketId, setTicketId] = useState(newTicketId);
  const [variantProduct, setVariantProduct] = useState<Product | null>(null);
  const [held, setHeld] = useState<HeldTicket[]>(() => (typeof window === 'undefined' ? [] : loadHeld()));
  const [showHeld, setShowHeld] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [stayOpen, setStayOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem(STAY_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [now, setNow] = useState(() => Date.now());
  const [customerQuery, setCustomerQuery] = useState('');
  const [linked, setLinked] = useState<CustomerHit | null>(null);
  const [hits, setHits] = useState<{ for: string; list: CustomerHit[] }>({ for: '', list: [] });
  const [searching, setSearching] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setForm = useCallback((patch: Partial<TicketForm>) => setFormState((f) => ({ ...f, ...patch })), []);

  const loc = useMemo(() => parseAddressLocation(form.mode === 'delivery' ? form.address : ''), [form.mode, form.address]);

  const showFlash = useCallback((tone: 'ok' | 'warn', text: string) => {
    setFlash({ tone, text });
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), tone === 'ok' ? 7000 : 3500);
  }, []);

  /* ───── clock ───── */
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  /* ───── derived ───── */
  const deliveryFee = form.mode === 'walkin' ? 0 : form.feeId === 'custom' ? form.customFee : DELIVERY_PRESETS.find((d) => d.id === form.feeId)?.fee ?? 0;
  const totals = useMemo(() => computeTotals(lines, form.discountMode, form.discountValue, deliveryFee), [lines, form.discountMode, form.discountValue, deliveryFee]);
  const inTicket = useMemo(() => {
    const m: Record<string, number> = {};
    for (const l of lines) m[l.product.id] = (m[l.product.id] ?? 0) + l.qty;
    return m;
  }, [lines]);

  const stockOfLine = useCallback((l: TicketLine) => stockFor(l.product, l.color, l.size), []);

  const disabledReason = useMemo((): string | null => {
    if (lines.length === 0) return 'Add items to charge';
    const phoneOk = isValidBdPhone(form.phone);
    if (form.mode === 'delivery') {
      if (!form.name.trim()) return 'Enter customer name';
      if (!phoneOk) return 'Enter a valid phone (01XXXXXXXXX)';
      if (form.address.trim().length < 5) return 'Enter delivery address';
    } else if (form.phone.trim() && !phoneOk) {
      return 'Phone number looks wrong';
    }
    if (form.pay === 'cash' && form.tendered > 0 && form.tendered < totals.total) return 'Cash received is less than total';
    return null;
  }, [lines.length, form, totals.total]);

  /* ───── ticket actions ───── */
  const addLine = useCallback(
    (product: Product, color: string, size: string) => {
      const stock = stockFor(product, color, size);
      const key = lineKey(product.id, color, size);
      setLines((prev) => {
        const idx = prev.findIndex((l) => l.key === key);
        const cap = Math.min(MAX_LINE_QTY, stock === undefined ? MAX_LINE_QTY : Math.max(0, stock));
        if (idx > -1) {
          if (prev[idx].qty >= cap) return prev;
          return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l));
        }
        if (cap <= 0) return prev;
        return [{ key, product, color, size, qty: 1 }, ...prev];
      });
      if (stock !== undefined && stock <= 0) showFlash('warn', `${product.name} (${color} / ${size}) is out of stock`);
      setError(null);
    },
    [showFlash]
  );

  const pickProduct = useCallback(
    (p: Product) => {
      if (isSingleOption(p)) {
        const o = buildOptions(p)[0];
        addLine(p, o.color, o.sizes[0].size);
      } else {
        setVariantProduct(p);
      }
    },
    [addLine]
  );

  const changeQty = useCallback((key: string, delta: number) => {
    setLines((prev) =>
      prev.flatMap((l) => {
        if (l.key !== key) return [l];
        const stock = stockFor(l.product, l.color, l.size);
        const cap = Math.min(MAX_LINE_QTY, stock === undefined ? MAX_LINE_QTY : Math.max(0, stock));
        const next = Math.min(cap, l.qty + delta);
        return next <= 0 ? [] : [{ ...l, qty: next }];
      })
    );
  }, []);

  const removeLine = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), []);

  const resetTicket = useCallback(() => {
    setLines([]);
    setFormState((f) => ({ ...BLANK_FORM, mode: f.mode, district: f.district }));
    setTicketId(newTicketId());
    setError(null);
    setLinked(null);
    setCustomerQuery('');
    setHits({ for: '', list: [] });
    setTicketOpen(false);
  }, []);

  const clearTicket = useCallback(() => {
    if (lines.length > 0 && !window.confirm('Clear all items from this ticket?')) return;
    resetTicket();
  }, [lines.length, resetTicket]);

  /* ───── hold / resume ───── */
  const toHeld = useCallback(
    (): HeldTicket => ({
      id: ticketId,
      savedAt: Date.now(),
      mode: form.mode,
      lines: lines.map((l) => ({ productId: l.product.id, color: l.color, size: l.size, qty: l.qty })),
      customer: { name: form.name, phone: form.phone, district: form.district, address: form.address },
      discountMode: form.discountMode,
      discountValue: form.discountValue,
      feeId: form.feeId,
      customFee: form.customFee
    }),
    [ticketId, form, lines]
  );

  const holdTicket = useCallback(() => {
    if (lines.length === 0) return;
    const next = [toHeld(), ...held.filter((h) => h.id !== ticketId)];
    setHeld(next);
    saveHeld(next);
    resetTicket();
    showFlash('ok', 'Ticket held — find it under “Held”');
  }, [lines.length, toHeld, held, ticketId, resetTicket, showFlash]);

  const resumeTicket = useCallback(
    (t: HeldTicket) => {
      let rest = held.filter((h) => h.id !== t.id);
      // Park whatever is on the counter right now instead of losing it.
      if (lines.length > 0) rest = [toHeld(), ...rest];
      const byId = new Map(productsList.map((p) => [p.id, p]));
      const restored: TicketLine[] = [];
      let missing = 0;
      for (const l of t.lines) {
        const p = byId.get(l.productId);
        if (!p) {
          missing += 1;
          continue;
        }
        restored.push({ key: lineKey(p.id, l.color, l.size), product: p, color: l.color, size: l.size, qty: l.qty });
      }
      setLines(restored);
      setFormState({ ...BLANK_FORM, mode: 'delivery', name: t.customer.name, phone: t.customer.phone, district: t.customer.district, address: t.customer.address, discountMode: t.discountMode, discountValue: t.discountValue, feeId: t.feeId, customFee: t.customFee });
      setTicketId(t.id);
      setHeld(rest);
      saveHeld(rest);
      setShowHeld(false);
      setLinked(null);
      setCustomerQuery(t.customer.phone || '');
      if (missing > 0) showFlash('warn', `${missing} item(s) are no longer in the catalog and were skipped`);
    },
    [held, lines.length, toHeld, productsList, showFlash]
  );

  const deleteHeld = useCallback(
    (id: string) => {
      const next = held.filter((h) => h.id !== id);
      setHeld(next);
      saveHeld(next);
    },
    [held]
  );

  /* ───── customer lookup: auto-search as you type, auto-select an exact phone match ───── */
  const q = customerQuery.trim();
  const phoneLike = q.length > 0 && /^[\d\s+\-]+$/.test(q);
  const searchKey = phoneLike ? cleanPhone(q) : q.toLowerCase();
  const searchEnabled = !linked && (phoneLike ? searchKey.length >= 5 : searchKey.length >= 3);

  const pickCustomer = useCallback(
    (c: CustomerHit) => {
      setLinked(c);
      setCustomerQuery('');
      setHits({ for: '', list: [] });
      setForm({ name: c.name, phone: c.phone, district: c.district || 'Dhaka', address: c.address && c.address !== 'Dhaka, Bangladesh' ? c.address : '' });
    },
    [setForm]
  );

  useEffect(() => {
    if (!searchEnabled) return;
    const controller = new AbortController();
    const key = searchKey;
    const exactPhone = phoneLike && key.length === 11;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/customers?query=${encodeURIComponent(key)}&pageSize=6`, { signal: controller.signal, cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) return;
        const list: CustomerHit[] = (data.customers || []).slice(0, 6).map((c: Record<string, unknown>) => ({
          name: String(c.name || ''),
          phone: String(c.phone || ''),
          district: String(c.district || 'Dhaka'),
          address: String(c.address || ''),
          totalOrders: Number(c.totalOrders || 0),
          totalSpent: Number(c.totalSpent || 0),
          userBlocked: Boolean(c.userBlocked)
        }));
        setHits({ for: key, list });
        // A complete phone number that matches a saved customer is selected automatically.
        const match = exactPhone ? list.find((c) => cleanPhone(c.phone) === key) : undefined;
        if (match) {
          pickCustomer(match);
          showFlash('ok', `Existing customer: ${match.name}${match.totalOrders ? ` · ${match.totalOrders} order${match.totalOrders === 1 ? '' : 's'}` : ''}`);
        }
      } catch {
        /* lookup is a convenience — ignore network errors */
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [searchEnabled, searchKey, phoneLike, pickCustomer, showFlash]);

  const suggestions = searchEnabled && hits.for === searchKey ? hits.list : [];
  const isNewCustomer = !linked && phoneLike && isValidBdPhone(q) && hits.for === searchKey && !searching && !hits.list.some((c) => cleanPhone(c.phone) === searchKey);

  const handleQuery = useCallback(
    (v: string) => {
      setCustomerQuery(v);
      // Typing a phone number fills the order's phone as well.
      if (/^[\d\s+\-]*$/.test(v)) setForm({ phone: v });
    },
    [setForm]
  );

  const unlinkCustomer = useCallback(() => {
    setLinked(null);
    setCustomerQuery('');
    setForm({ name: '', phone: '', address: '' });
  }, [setForm]);

  const saveCustomer = useCallback(async () => {
    if (savingCustomer) return;
    setSavingCustomer(true);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, phone: form.phone, district: form.district, address: form.address })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        showFlash('warn', body?.error || 'Could not save the customer');
        return;
      }
      pickCustomer(body.customer as CustomerHit);
      showFlash('ok', body.existing ? 'Customer already existed — selected' : 'Customer saved');
    } finally {
      setSavingCustomer(false);
    }
  }, [savingCustomer, form.name, form.phone, form.district, form.address, pickCustomer, showFlash]);

  /** Add-customer dialog: saves, links to this ticket, returns an error text or null. */
  const addCustomer = useCallback(
    async (d: { name: string; phone: string; email: string; district: string; address: string }): Promise<string | null> => {
      try {
        const res = await fetch('/api/customers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.success) return body?.error || 'Could not save the customer';
        pickCustomer({ ...(body.customer as CustomerHit), address: d.address || (body.customer as CustomerHit).address });
        showFlash('ok', body.existing ? 'Customer already existed — selected' : 'Customer saved');
        return null;
      } catch {
        return 'Network error — try again';
      }
    },
    [pickCustomer, showFlash]
  );

  /* ───── charge ───── */
  const charge = useCallback(async () => {
    if (submitting || disabledReason) return;
    setSubmitting(true);
    setError(null);

    const walkin = form.mode === 'walkin';
    const pay = PAYMENTS.find((p) => p.id === form.pay) ?? PAYMENTS[0];
    const phone = cleanPhone(form.phone);
    const preset = DELIVERY_PRESETS.find((d) => d.id === form.feeId);

    const order: OrderRecord = {
      id: ticketId,
      date: new Date().toISOString(),
      createdAt: Date.now(),
      items: lines.map((l) => ({ product: l.product, selectedColor: l.color, selectedSize: l.size, quantity: l.qty })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingFee: deliveryFee,
      total: totals.total,
      // An in-store sale is handed over on the spot.
      status: walkin ? 'Delivered' : form.status,
      shippingAddress: {
        fullName: form.name.trim() || 'Walk-in Customer',
        phone: phone || 'WALKIN',
        district: walkin ? 'In-store' : form.district,
        city: walkin ? 'In-store' : form.district,
        fullAddress: walkin ? 'In-store sale' : form.address.trim(),
        street: walkin ? '' : form.address.trim()
      },
      deliveryMethod: walkin ? 'In-store sale' : `${preset?.label ?? 'Custom delivery'} (৳${deliveryFee})`,
      paymentMethod: pay.stored,
      paymentStatus: pay.paid ? 'Paid' : 'Pending',
      trackingNumber: `TRK-POS-${Math.floor(100000 + Math.random() * 900000)}`,
      estimatedDelivery: walkin ? 'Handed over in store' : '2-3 Business Days',
      ...(phone ? { userEmail: `${phone}@falakcloset.com` } : {}),
      ...(!walkin && loc.isRecognized
        ? { deliveryZone: loc.divisionNameEn || undefined, deliverySubArea: loc.thanaNameEn || loc.districtNameEn || undefined }
        : {})
    } as OrderRecord;

    try {
      const res = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        setError(body?.error || `Could not save the order (HTTP ${res.status}). Nothing was charged.`);
        return;
      }
      const saved: OrderRecord = { ...order, ...body.order };
      onOrderCreated(saved);
      resetTicket();
      showFlash('ok', `Sale #${saved.id} saved · ${formatCurrency(saved.total)}`);
      if (!stayOpen) onClose();
    } catch (err) {
      setError((err as Error).message || 'Network error — the order was not saved.');
    } finally {
      setSubmitting(false);
    }
  }, [submitting, disabledReason, form, ticketId, lines, totals, deliveryFee, loc, onOrderCreated, resetTicket, showFlash, stayOpen, onClose]);

  /* ───── closing ───── */
  const requestClose = useCallback(() => {
    if (lines.length > 0) {
      if (!window.confirm(`This ticket has ${totals.pieces} item(s).\n\nOK = hold it and close the POS.\nCancel = keep working.`)) return;
      const next = [toHeld(), ...held.filter((h) => h.id !== ticketId)];
      saveHeld(next);
    }
    onClose();
  }, [lines.length, totals.pieces, toHeld, held, ticketId, onClose]);

  /* ───── keyboard: F2 search · F4 hold · F8 charge · Esc back/close ───── */
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === 'F4') {
        e.preventDefault();
        holdTicket();
      } else if (e.key === 'F8') {
        e.preventDefault();
        void charge();
      } else if (e.key === 'Escape') {
        if (variantProduct) setVariantProduct(null);
        else if (showHeld) setShowHeld(false);
        else if (ticketOpen) setTicketOpen(false);
        else {
          const t = e.target as HTMLElement;
          if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
          requestClose();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, holdTicket, charge, requestClose, variantProduct, showHeld, ticketOpen]);

  // Lock page scroll behind the terminal.
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  // Focus the scan box when the terminal opens.
  useEffect(() => {
    if (isOpen) searchRef.current?.focus();
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleStay = () => {
    const next = !stayOpen;
    setStayOpen(next);
    try {
      localStorage.setItem(STAY_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  };

  const ticketPane = (showClose: boolean) => (
    <TicketPane
      ticketId={ticketId}
      lines={lines}
      form={form}
      setForm={setForm}
      totals={totals}
      deliveryFee={deliveryFee}
      stockOf={stockOfLine}
      onQty={changeQty}
      onRemove={removeLine}
      onClear={clearTicket}
      onHold={holdTicket}
      onCharge={() => void charge()}
      onClose={() => setTicketOpen(false)}
      submitting={submitting}
      error={error}
      disabledReason={disabledReason}
      suggestions={suggestions}
      onPickCustomer={pickCustomer}
      showClose={showClose}
      query={customerQuery}
      onQuery={handleQuery}
      linked={linked}
      onUnlink={unlinkCustomer}
      searching={searching}
      isNewCustomer={isNewCustomer}
      onSaveCustomer={() => void saveCustomer()}
      onAddCustomer={addCustomer}
      savingCustomer={savingCustomer}
    />
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Point of sale" className="fixed inset-0 z-50 flex flex-col bg-[#F6F3EE] text-stone-900">
      {/* Top bar */}
      <header className="grid h-[68px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-stone-200/70 bg-white/80 px-3 backdrop-blur-md sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#C0141C] to-[#7A070C] text-white shadow-[0_8px_18px_-8px_rgba(155,5,11,0.9)]">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <div className="hidden min-w-0 leading-tight sm:block">
            <h2 className="truncate font-serif text-lg font-bold text-stone-900">Falak Closet</h2>
            <p className="flex items-center gap-1.5 text-[11px] text-stone-500">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              Point of sale
              <span className="text-stone-300">·</span>
              <Clock className="h-3 w-3" /> {new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>

        {/* Online shop: every POS order is a delivery order */}
        <div className="flex h-11 items-center gap-2 rounded-full bg-stone-900 px-5 text-sm font-semibold text-white shadow-md">
          <Truck className="h-4 w-4" /> Delivery order
        </div>

        <div className="flex items-center justify-end gap-2">
          <button onClick={toggleStay} role="switch" aria-checked={stayOpen} title="Stay in POS after each sale" className="hidden h-10 items-center gap-2 rounded-full px-3 text-xs font-semibold text-stone-600 hover:bg-stone-100 xl:flex cursor-pointer">
            <span className={`relative h-5 w-9 rounded-full transition-colors ${stayOpen ? 'bg-emerald-500' : 'bg-stone-300'}`}>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${stayOpen ? 'left-[18px]' : 'left-0.5'}`} />
            </span>
            Stay open
          </button>
          <button onClick={() => setShowHeld(true)} className="relative flex h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-stone-700 shadow-xs ring-1 ring-stone-200 hover:ring-stone-400 cursor-pointer">
            <Pause className="h-4 w-4" /> <span className="hidden sm:inline">Held</span>
            {held.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9B050B] px-1.5 text-[11px] font-bold text-white">{held.length}</span>}
          </button>
          <button onClick={requestClose} aria-label="Close POS" title="Close (Esc)" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs ring-1 ring-stone-200 hover:text-stone-900 hover:ring-stone-400 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Flash */}
      {flash && (
        <div role="status" className={`flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold ${flash.tone === 'ok' ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-stone-900'}`}>
          {flash.tone === 'ok' && <CheckCircle2 className="h-4 w-4" />}
          {flash.text}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <section aria-label="Products" className="flex min-w-0 flex-1 flex-col">
          <CatalogPane products={productsList} inTicket={inTicket} onPick={pickProduct} searchRef={searchRef} />
        </section>

        {/* Desktop ticket */}
        <aside aria-label="Ticket" className="hidden w-[400px] shrink-0 border-l border-stone-200 lg:block xl:w-[430px]">
          {ticketPane(false)}
        </aside>
      </div>

      {/* Tablet / phone: ticket sheet + floating bar */}
      {ticketOpen && <div className="fixed inset-0 z-[60] bg-white lg:hidden">{ticketPane(true)}</div>}
      {!ticketOpen && (
        <button onClick={() => setTicketOpen(true)} className="fixed bottom-4 left-4 right-4 z-40 flex h-16 items-center justify-between rounded-full bg-stone-900 px-6 text-white shadow-[0_20px_40px_-12px_rgba(0,0,0,0.6)] active:scale-[0.99] lg:hidden cursor-pointer">
          <span className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="relative">
              <ShoppingBag className="h-5 w-5" />
              {totals.pieces > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#9B050B] px-1 text-[10px] font-bold">{totals.pieces}</span>}
            </span>
            {totals.pieces === 0 ? 'Ticket is empty' : `View ticket`}
          </span>
          <span className="font-serif text-xl font-bold text-[#F2C76E]">{formatCurrency(totals.pieces === 0 ? 0 : totals.total)}</span>
        </button>
      )}

      {variantProduct && (
        <VariantSheet
          product={variantProduct}
          qtyOf={(c, s) => lines.find((l) => l.key === lineKey(variantProduct.id, c, s))?.qty ?? 0}
          onAdd={(c, s) => addLine(variantProduct, c, s)}
          onClose={() => setVariantProduct(null)}
        />
      )}
      {showHeld && <HeldDrawer held={held} products={productsList} onResume={resumeTicket} onDelete={deleteHeld} onClose={() => setShowHeld(false)} />}

      <span className="sr-only" aria-live="polite">
        {totals.pieces} items, total {totals.total}
      </span>
    </div>
  );
}

