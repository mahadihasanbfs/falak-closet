/**
 * posModel.ts — pure helpers for the POS terminal (no React).
 * Prices/stock come from the product's variation matrix; falls back to product-level values.
 */
import type { Product } from '@/data/products';
import { getProductVariationColorHex, getProductVariationPrice } from '@/lib/utils';

export type SaleMode = 'walkin' | 'delivery';
export type PayMethod = 'cash' | 'bkash' | 'card' | 'cod';
export type DiscountMode = 'amount' | 'percent';

export interface TicketLine {
  key: string;
  product: Product;
  color: string;
  size: string;
  qty: number;
}

export interface SizeOption {
  size: string;
  price: number;
  /** undefined = stock not tracked */
  stock: number | undefined;
}
export interface VariantOption {
  color: string;
  hex: string;
  sizes: SizeOption[];
}

export const MAX_LINE_QTY = 99;

export const DISTRICTS = ['Dhaka', 'Chittagong', 'Sylhet', 'Rajshahi', 'Khulna', 'Barisal', 'Rangpur', 'Mymensingh', 'Comilla', 'Gazipur', 'Narayanganj', 'Other'];

export const DELIVERY_PRESETS = [
  { id: 'inside', label: 'Inside Dhaka', fee: 80 },
  { id: 'sub', label: 'Dhaka sub-area', fee: 100 },
  { id: 'outside', label: 'Outside Dhaka', fee: 150 },
  { id: 'free', label: 'Free', fee: 0 }
] as const;

export const PAYMENTS: { id: PayMethod; label: string; stored: string; paid: boolean; deliveryOnly?: boolean; walkinOnly?: boolean }[] = [
  { id: 'cod', label: 'Cash on Delivery', stored: 'Cash on Delivery (COD)', paid: false, deliveryOnly: true },
  { id: 'cash', label: 'Cash', stored: 'Admin POS Cash', paid: true },
  { id: 'bkash', label: 'bKash', stored: 'Bkash Direct Payment', paid: true },
  { id: 'card', label: 'Card / Bank', stored: 'Card / Bank Transfer', paid: true }
];

export const lineKey = (productId: string, color: string, size: string) => `${productId}|${color}|${size}`;

/** Visible, sellable color × size options of a product, with price and stock. */
export function buildOptions(p: Product): VariantOption[] {
  const vars = (p.variations || []).filter((v) => !v.isHidden && (v.colorName || '').trim() && (v.size || '').trim());
  if (vars.length > 0) {
    const map = new Map<string, VariantOption>();
    for (const v of vars) {
      const key = v.colorName.trim().toLowerCase();
      const opt = map.get(key) ?? { color: v.colorName.trim(), hex: v.colorHex || getProductVariationColorHex(p, v.colorName) || '#a8a29e', sizes: [] };
      if (!opt.sizes.some((s) => s.size === v.size)) {
        opt.sizes.push({ size: v.size, price: getProductVariationPrice(p, v.colorName, v.size), stock: v.stock });
      }
      map.set(key, opt);
    }
    return [...map.values()];
  }
  const colors = p.colors && p.colors.length > 0 ? p.colors.map((c) => ({ name: c.name, hex: c.hex })) : [{ name: 'Default', hex: '#a8a29e' }];
  const sizes = p.sizes && p.sizes.length > 0 ? p.sizes : ['Free Size'];
  return colors.map((c) => ({
    color: c.name,
    hex: c.hex || '#a8a29e',
    sizes: sizes.map((s) => ({ size: s, price: p.price || 0, stock: p.stock }))
  }));
}

export function stockFor(p: Product, color: string, size: string): number | undefined {
  const opt = buildOptions(p)
    .find((o) => o.color.toLowerCase() === color.toLowerCase())
    ?.sizes.find((s) => s.size === size);
  return opt ? opt.stock : p.stock;
}

/** Total sellable pieces; undefined when untracked. */
export function totalStock(p: Product): number | undefined {
  const all = buildOptions(p).flatMap((o) => o.sizes.map((s) => s.stock));
  if (all.every((s) => s === undefined)) return undefined;
  return all.reduce<number>((sum, s) => sum + Math.max(0, s ?? 0), 0);
}

export function priceRange(p: Product): { min: number; max: number } {
  const prices = buildOptions(p).flatMap((o) => o.sizes.map((s) => s.price)).filter((n) => n > 0);
  if (prices.length === 0) return { min: p.price || 0, max: p.price || 0 };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export const isSingleOption = (p: Product) => {
  const o = buildOptions(p);
  return o.length === 1 && o[0].sizes.length === 1;
};

export const unitPrice = (l: Pick<TicketLine, 'product' | 'color' | 'size'>) => getProductVariationPrice(l.product, l.color, l.size);

export interface Totals {
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  pieces: number;
}

export function computeTotals(lines: TicketLine[], discountMode: DiscountMode, discountValue: number, delivery: number): Totals {
  const subtotal = lines.reduce((s, l) => s + unitPrice(l) * l.qty, 0);
  const raw = discountMode === 'percent' ? (subtotal * Math.min(100, Math.max(0, discountValue))) / 100 : Math.max(0, discountValue);
  const discount = Math.min(subtotal, Math.round(raw));
  return {
    subtotal,
    discount,
    delivery,
    total: Math.max(0, subtotal - discount + delivery),
    pieces: lines.reduce((s, l) => s + l.qty, 0)
  };
}

/** Stable per ticket so a retried request cannot create a second order. */
export function newTicketId(): string {
  return `FLK-POS-${Math.floor(100000 + Math.random() * 900000)}`;
}

export function isValidBdPhone(raw: string): boolean {
  const d = raw.replace(/\D/g, '').replace(/^88/, '');
  return d.length === 11 && d.startsWith('01');
}
export const cleanPhone = (raw: string) => raw.replace(/\D/g, '').replace(/^88/, '');

/** Quick cash buttons: the next round notes above the total. */
export function cashSuggestions(total: number): number[] {
  if (total <= 0) return [];
  const steps = [50, 100, 500, 1000, 2000, 5000];
  const out = new Set<number>();
  for (const s of steps) {
    const up = Math.ceil(total / s) * s;
    if (up > total) out.add(up);
  }
  return [...out].slice(0, 4);
}

/* ───────────── held tickets (local, per browser) ───────────── */

export interface HeldTicket {
  id: string;
  savedAt: number;
  mode: SaleMode;
  lines: { productId: string; color: string; size: string; qty: number }[];
  customer: { name: string; phone: string; district: string; address: string };
  discountMode: DiscountMode;
  discountValue: number;
  feeId: string;
  customFee: number;
  note?: string;
}

const HELD_KEY = 'falak:pos-held';

export function loadHeld(): HeldTicket[] {
  try {
    const raw = localStorage.getItem(HELD_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
export function saveHeld(list: HeldTicket[]) {
  try {
    localStorage.setItem(HELD_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    /* storage unavailable — holding is best-effort */
  }
}
