/**
 * orderFlow.ts — shared order-management helpers (statuses, next step, age, contact links).
 */
import type { OrderRecord } from '@/context/CartContext';

type Status = OrderRecord['status'];

/** Normal fulfilment path. `null` = a human must look (payment problems, holds, end states). */
export const NEXT_STATUS: Partial<Record<string, Status | null>> = {
  Pending: 'Confirmed',
  Confirmed: 'Processing',
  Processing: 'Packed',
  'Quality Checked': 'Packed',
  Packed: 'Ready for Shipment',
  'Ready for Shipment': 'Shipped',
  Shipped: 'Delivered',
  'Out for Delivery': 'Delivered'
};

export function nextStatus(status: string): Status | null {
  return (NEXT_STATUS[status] as Status | null | undefined) ?? null;
}

/** Button label for moving to the next status. */
export function nextActionLabel(next: Status): string {
  switch (next) {
    case 'Confirmed':
      return 'Confirm';
    case 'Processing':
      return 'Start processing';
    case 'Packed':
      return 'Mark packed';
    case 'Ready for Shipment':
      return 'Ready to ship';
    case 'Shipped':
      return 'Mark shipped';
    case 'Delivered':
      return 'Mark delivered';
    default:
      return `Mark ${next}`;
  }
}

export const STAGES = ['Placed', 'Confirmed', 'Preparing', 'Shipped', 'Delivered'] as const;

/** Index of the stage reached (0–4), or -1 for cancelled / returned / failed orders. */
export function stageIndex(status: string): number {
  switch (status) {
    case 'Pending':
    case 'Payment Pending':
    case 'On Hold':
      return 0;
    case 'Confirmed':
      return 1;
    case 'Processing':
    case 'Quality Checked':
    case 'Packed':
    case 'Ready for Shipment':
      return 2;
    case 'Shipped':
    case 'Out for Delivery':
      return 3;
    case 'Delivered':
    case 'Completed':
      return 4;
    default:
      return -1;
  }
}

/** Orders that are waiting on the shop owner. */
export function needsAction(status: string): boolean {
  const i = stageIndex(status);
  return i >= 0 && i <= 2;
}

export function statusBadgeStyle(status: string): string {
  switch (status) {
    case 'Delivered':
    case 'Completed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-300';
    case 'Shipped':
    case 'Out for Delivery':
    case 'Ready for Shipment':
    case 'Packed':
      return 'bg-sky-50 text-sky-800 border-sky-300';
    case 'Confirmed':
    case 'Processing':
      return 'bg-violet-50 text-violet-800 border-violet-300';
    case 'Pending':
    case 'Payment Pending':
    case 'Refund Processing':
    case 'Return Requested':
    case 'On Hold':
    case 'Quality Checked':
      return 'bg-amber-50 text-amber-800 border-amber-300';
    case 'Cancelled':
    case 'Payment Failed':
    case 'Failed Delivery':
      return 'bg-rose-50 text-rose-800 border-rose-300';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-300';
  }
}

export function orderTimeMs(o: Pick<OrderRecord, 'date' | 'createdAt'>): number {
  const t = new Date(o.date).getTime();
  if (!Number.isNaN(t)) return t;
  return typeof o.createdAt === 'number' ? o.createdAt : 0;
}

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export function ageLabel(ms: number): string {
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MIN))}m ago`;
  if (ms < DAY) return `${Math.round(ms / HOUR)}h ago`;
  return `${Math.floor(ms / DAY)}d ago`;
}

export const OVERDUE_MS = DAY;

/** Digits-only international number for wa.me links (Bangladesh default). */
export function whatsappLink(phone: string, text?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const intl = digits.startsWith('880') ? digits : digits.startsWith('0') ? `88${digits}` : digits;
  return `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
