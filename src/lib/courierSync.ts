/**
 * courierSync.ts — server-side: apply a Pathao status to an order, and pull
 * fresh statuses from Pathao. Used by the webhook (push) and the sync endpoints (pull),
 * so both behave identically.
 */
import { prisma } from '@/lib/prisma';
import { adjustStockForOrderItems, serializeOrder } from '@/lib/orders';
import { broadcastSocketEventServer } from '@/lib/socketServerBroadcast';
import { getPathaoOrderInfo, isPathaoConfigured } from '@/lib/shipping/pathao';
import { mapCourierStatus, shouldApplyStatus } from '@/lib/shipping/courierStatus';

type OrderRow = NonNullable<Awaited<ReturnType<typeof prisma.order.findFirst>>>;

const RESTOCK = new Set(['Cancelled', 'Returned', 'Refunded', 'Payment Failed', 'Failed Delivery']);
const TERMINAL = ['Delivered', 'Completed', 'Cancelled', 'Returned', 'Refunded', 'Refund Processing', 'Payment Failed'];

export interface CourierChange {
  orderNumber: string;
  from: string;
  to: string;
  courierStatus: string;
}

/** Apply one courier status to an order. Returns the change, or null when nothing changed. */
export async function applyCourierUpdate(order: OrderRow, rawStatus: string, consignmentId?: string): Promise<CourierChange | null> {
  const decision = mapCourierStatus(rawStatus);
  const apply = shouldApplyStatus(order.status, decision.status);

  const data: Record<string, unknown> = {};
  const courierLabel = decision.label || rawStatus;
  if (courierLabel && courierLabel !== order.courierStatus) data.courierStatus = courierLabel;
  if (apply && decision.status) data.status = decision.status;
  if (apply && decision.markAsPaid && order.paymentStatus !== 'Paid') data.paymentStatus = 'Paid';
  if (consignmentId && !order.consignmentId) data.consignmentId = consignmentId;

  if (Object.keys(data).length === 0) return null;

  const updated = await prisma.order.update({ where: { id: order.id }, data });

  if (apply && decision.status) {
    const was = order.status;
    const now = decision.status;
    try {
      if (RESTOCK.has(now) && !RESTOCK.has(was)) await adjustStockForOrderItems(order.items, 'increase');
      else if (!RESTOCK.has(now) && RESTOCK.has(was)) await adjustStockForOrderItems(order.items, 'decrease');
    } catch (err) {
      console.error('[courierSync] stock adjustment failed:', err);
    }
  }

  void broadcastSocketEventServer('order_updated', serializeOrder(updated));
  return { orderNumber: order.orderNumber, from: order.status, to: (data.status as string) ?? order.status, courierStatus: courierLabel };
}

export interface SyncResult {
  configured: boolean;
  checked: number;
  updated: number;
  failed: number;
  changes: CourierChange[];
}

/**
 * Pull live Pathao statuses for orders that are still on their way.
 * `orderNumber` limits it to one order; otherwise the least recently touched orders go first.
 */
export async function syncOrdersFromPathao(opts: { orderNumber?: string; limit?: number } = {}): Promise<SyncResult> {
  const result: SyncResult = { configured: await isPathaoConfigured(), checked: 0, updated: 0, failed: 0, changes: [] };
  if (!result.configured) return result;

  const orders = await prisma.order.findMany({
    where: {
      consignmentId: { not: null },
      ...(opts.orderNumber ? { orderNumber: opts.orderNumber } : { status: { notIn: TERMINAL } }),
    },
    orderBy: { updatedAt: 'asc' },
    take: opts.limit ?? 40,
  });

  const queue = orders.filter((o) => o.consignmentId);
  const CONCURRENCY = 5;
  let cursor = 0;

  const worker = async () => {
    while (cursor < queue.length) {
      const order = queue[cursor++];
      result.checked += 1;
      try {
        const info = await getPathaoOrderInfo(order.consignmentId as string);
        const raw = info.order_status_slug || info.order_status || '';
        if (!raw) continue;
        const change = await applyCourierUpdate(order, raw, order.consignmentId as string);
        if (change) {
          result.updated += 1;
          result.changes.push(change);
        } else {
          // Touch updatedAt so the next run checks other orders first.
          await prisma.order.update({ where: { id: order.id }, data: { courierStatus: order.courierStatus ?? mapCourierStatus(raw).label } });
        }
      } catch (err) {
        result.failed += 1;
        console.warn(`[courierSync] ${order.orderNumber}:`, err instanceof Error ? err.message : err);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
  return result;
}
