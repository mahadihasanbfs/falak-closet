import { NextRequest, NextResponse } from 'next/server';
import { syncOrdersFromPathao } from '@/lib/courierSync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET /api/cron/pathao-sync — for any scheduler (Vercel Cron, cron-job.org, GitHub Actions…).
 * Requires `Authorization: Bearer <CRON_SECRET>`; disabled until CRON_SECRET is set.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await syncOrdersFromPathao({ limit: 60 });
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    console.error('[GET /api/cron/pathao-sync]', err);
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : 'Sync failed' }, { status: 500 });
  }
}
