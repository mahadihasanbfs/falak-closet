/**
 * pathaoConfig.ts — Pathao credentials entered by the admin (Store settings).
 *
 * Stored in the SiteSetting collection under the private key "pathao". Values
 * saved here win over the PATHAO_* environment variables, so the admin can
 * change them without a redeploy. Server only. This key must never be served
 * by the public /api/settings route.
 */

import { prisma } from '@/lib/prisma';

export const PATHAO_SETTING_KEY = 'pathao';

export interface PathaoSettings {
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  storeId: string;
  baseUrl: string;
  /** Dispatch defaults used when sending an order to Pathao. */
  defaultDeliveryType: 48 | 12;
  defaultWeight: number;
  defaultInstruction: string;
}

const EMPTY: PathaoSettings = { clientId: '', clientSecret: '', username: '', password: '', storeId: '', baseUrl: '', defaultDeliveryType: 48, defaultWeight: 0.5, defaultInstruction: '' };

let cache: { at: number; value: PathaoSettings } | null = null;
const TTL_MS = 30_000;

function clean(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export function clearPathaoSettingsCache() {
  cache = null;
}

export async function loadPathaoSettings(): Promise<PathaoSettings> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  let value = EMPTY;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: PATHAO_SETTING_KEY } });
    const raw = (row?.value ?? {}) as Record<string, unknown>;
    value = {
      clientId: clean(raw.clientId),
      clientSecret: clean(raw.clientSecret),
      username: clean(raw.username),
      password: clean(raw.password),
      storeId: clean(raw.storeId),
      baseUrl: clean(raw.baseUrl),
      defaultDeliveryType: Number(raw.defaultDeliveryType) === 12 ? 12 : 48,
      defaultWeight: Number.isFinite(Number(raw.defaultWeight)) && Number(raw.defaultWeight) >= 0.5 && Number(raw.defaultWeight) <= 10 ? Number(raw.defaultWeight) : 0.5,
      defaultInstruction: clean(raw.defaultInstruction),
    };
  } catch (err) {
    console.error('[pathaoConfig] could not read saved settings', err);
  }
  cache = { at: Date.now(), value };
  return value;
}
