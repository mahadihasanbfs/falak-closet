import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/session';
import { getPathaoAccessToken, getPathaoStores, resetPathaoToken } from '@/lib/shipping/pathao';
import { PATHAO_SETTING_KEY, clearPathaoSettingsCache, loadPathaoSettings } from '@/lib/shipping/pathaoConfig';

export const dynamic = 'force-dynamic';

const TEXT_FIELDS = ['clientId', 'username', 'storeId', 'baseUrl'] as const;
const SECRET_FIELDS = ['clientSecret', 'password'] as const;

function unauthorized() {
  return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 401 });
}

/** Never returns the secret or password, only whether each one is set. */
async function publicView() {
  const saved = await loadPathaoSettings();
  const envReady = Boolean(process.env.PATHAO_CLIENT_ID && process.env.PATHAO_CLIENT_SECRET);
  return {
    clientId: saved.clientId,
    username: saved.username,
    storeId: saved.storeId,
    baseUrl: saved.baseUrl,
    defaultDeliveryType: saved.defaultDeliveryType,
    defaultWeight: saved.defaultWeight,
    defaultInstruction: saved.defaultInstruction,
    configured: Boolean(
      (saved.clientId || process.env.PATHAO_CLIENT_ID) &&
        (saved.clientSecret || process.env.PATHAO_CLIENT_SECRET) &&
        (saved.username || process.env.PATHAO_USERNAME) &&
        (saved.password || process.env.PATHAO_PASSWORD)
    ),
    hasClientSecret: Boolean(saved.clientSecret),
    hasPassword: Boolean(saved.password),
    savedByAdmin: Boolean(saved.clientId && saved.clientSecret && saved.username && saved.password),
    envFallback: envReady,
  };
}

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorized();
  return NextResponse.json({ success: true, settings: await publicView() });
}

/**
 * POST body: { clientId, clientSecret, username, password, storeId?, baseUrl? }
 * A blank secret/password keeps the one already saved.
 * POST body { action: 'test' } checks the saved credentials with Pathao.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorized();
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    if (body.action === 'test') {
      resetPathaoToken();
      clearPathaoSettingsCache();
      try {
        await getPathaoAccessToken();
        return NextResponse.json({ success: true, message: 'Connected to Pathao.' });
      } catch (err) {
        return NextResponse.json({ success: false, error: err instanceof Error ? err.message : 'Could not connect to Pathao' }, { status: 400 });
      }
    }

    if (body.action === 'stores') {
      try {
        const stores = await getPathaoStores();
        return NextResponse.json({ success: true, stores });
      } catch (err) {
        return NextResponse.json({ success: false, error: err instanceof Error ? err.message : 'Could not load stores' }, { status: 400 });
      }
    }

    const current = await loadPathaoSettings();
    const next: Record<string, string> = {};
    for (const f of TEXT_FIELDS) {
      const v = body[f];
      if (v !== undefined && typeof v !== 'string') return NextResponse.json({ success: false, error: `${f} must be text` }, { status: 400 });
      next[f] = typeof v === 'string' ? v.trim() : current[f];
    }
    for (const f of SECRET_FIELDS) {
      const v = body[f];
      if (v !== undefined && typeof v !== 'string') return NextResponse.json({ success: false, error: `${f} must be text` }, { status: 400 });
      next[f] = typeof v === 'string' && v.trim() ? v.trim() : current[f];
    }
    if (next.baseUrl && !/^https:\/\//i.test(next.baseUrl)) {
      return NextResponse.json({ success: false, error: 'Base URL must start with https://' }, { status: 400 });
    }
    if (next.storeId && !/^\d+$/.test(next.storeId)) {
      return NextResponse.json({ success: false, error: 'Store ID must be a number' }, { status: 400 });
    }

    const dt = body.defaultDeliveryType === undefined ? current.defaultDeliveryType : Number(body.defaultDeliveryType);
    if (dt !== 48 && dt !== 12) return NextResponse.json({ success: false, error: 'Delivery speed must be Standard or Express' }, { status: 400 });
    const w = body.defaultWeight === undefined ? current.defaultWeight : Number(body.defaultWeight);
    if (!Number.isFinite(w) || w < 0.5 || w > 10) return NextResponse.json({ success: false, error: 'Default weight must be between 0.5 and 10 kg' }, { status: 400 });
    const note = body.defaultInstruction === undefined ? current.defaultInstruction : String(body.defaultInstruction).trim().slice(0, 200);
    const value = { ...next, defaultDeliveryType: dt, defaultWeight: w, defaultInstruction: note };

    await prisma.siteSetting.upsert({
      where: { key: PATHAO_SETTING_KEY },
      update: { value },
      create: { key: PATHAO_SETTING_KEY, value },
    });
    clearPathaoSettingsCache();
    resetPathaoToken();

    return NextResponse.json({ success: true, message: 'Pathao settings saved', settings: await publicView() });
  } catch (err) {
    console.error('[POST /api/admin/pathao]', err);
    return NextResponse.json({ success: false, error: 'Could not save Pathao settings' }, { status: 500 });
  }
}
