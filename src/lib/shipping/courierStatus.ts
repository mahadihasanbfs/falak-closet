/**
 * courierStatus.ts — pure mapping from Pathao statuses to shop order statuses.
 *
 * Pathao sends different spellings depending on the channel: webhook events look
 * like "order.assigned-for-delivery", the order-info API like "Pickup_Requested".
 * Everything is normalised to snake_case first, then matched most-specific first
 * (the old substring matcher read "assigned-for-delivery" and "delivery-failed"
 * as "Delivered").
 */
export type ShopStatus =
  | 'Confirmed'
  | 'Ready for Shipment'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Returned'
  | 'Failed Delivery'
  | 'Cancelled';

export interface CourierDecision {
  /** Shop status this courier event maps to; null = informational only (keep current status). */
  status: ShopStatus | null;
  /** Short human label for the courier chip. */
  label: string;
  markAsPaid?: boolean;
}

export function normaliseCourierStatus(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/^order[._-]/, '')
    .replace(/[\s._-]+/g, '_')
    .trim();
}

export function mapCourierStatus(raw: string): CourierDecision {
  const s = normaliseCourierStatus(raw);
  if (!s) return { status: null, label: 'Unknown' };

  // Pickup problems never cancel the customer's order.
  if (s.includes('pickup_cancel') || s.includes('pickup_failed')) return { status: null, label: 'Pickup issue' };
  if (s === 'on_hold' || s.includes('hold')) return { status: null, label: 'On hold at courier' };

  if (s.includes('delivery_failed') || s === 'failed' || s.includes('failed_delivery')) return { status: 'Failed Delivery', label: 'Delivery failed' };
  if (s.includes('return')) return { status: 'Returned', label: 'Returned' };
  if (s.includes('cancel') || s.includes('reject')) return { status: 'Cancelled', label: 'Cancelled' };

  if (s.includes('assigned_for_delivery') || s.includes('out_for_delivery') || s.includes('ready_for_delivery')) {
    return { status: 'Out for Delivery', label: 'Out for delivery' };
  }
  if (s.includes('partial') || s === 'delivered' || s.includes('payment_collected') || s === 'completed' || s === 'paid') {
    return { status: 'Delivered', label: s.includes('partial') ? 'Partially delivered' : 'Delivered', markAsPaid: true };
  }
  if (s.includes('transit') || s.includes('sorting') || s.includes('last_mile') || s.includes('on_the_way')) {
    return { status: 'Shipped', label: 'In transit' };
  }
  if (s === 'picked' || s.includes('picked_up')) return { status: 'Shipped', label: 'Picked up' };
  if (s.includes('pickup') || s.includes('assigned') || s.includes('accept') || s === 'created' || s === 'pending' || s === 'updated') {
    return { status: 'Ready for Shipment', label: 'Waiting for pickup' };
  }
  return { status: null, label: raw };
}

/** Order of the normal fulfilment path; anything missing is a side state (cancelled, failed…). */
const RANK: Record<string, number> = {
  Pending: 0,
  'Payment Pending': 0,
  Confirmed: 1,
  Processing: 2,
  'Quality Checked': 2,
  Packed: 3,
  'Ready for Shipment': 4,
  Shipped: 5,
  'Out for Delivery': 6,
  Delivered: 7,
  Completed: 8
};

/** The shop owner's own end states — a courier event must never override them. */
const LOCKED = new Set(['Completed', 'Cancelled', 'Refunded', 'Refund Processing', 'Return Requested', 'Payment Failed']);

/**
 * Should `next` replace `current`? Forward progress and real problems apply;
 * late/out-of-order events (e.g. "picked" arriving after "delivered") do not.
 */
export function shouldApplyStatus(current: string, next: ShopStatus | null): boolean {
  if (!next || next === current) return false;
  if (LOCKED.has(current)) return false;
  if (next === 'Returned' || next === 'Failed Delivery' || next === 'Cancelled') return current !== 'Delivered';
  const from = RANK[current];
  const to = RANK[next];
  if (from === undefined) return true; // coming back from a side state (e.g. Failed Delivery → re-attempt)
  return to > from;
}
