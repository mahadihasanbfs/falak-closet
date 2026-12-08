import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/session';
import { syncOrdersFromPathao } from '@/lib/courierSync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST /api/admin/orders/sync-pathao   body: { orderNumber? }
 * Pulls live Pathao statuses for in-flight orders (or one order) and applies them.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const orderNumber = typeof body?.orderNumber === 'string' && body.orderNumber.trim() ? body.orderNumber.trim() : undefined;
    const result = await syncOrdersFromPathao({ orderNumber });
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    console.error('[POST /api/admin/orders/sync-pathao]', err);
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : 'Sync failed' }, { status: 500 });
  }
}
