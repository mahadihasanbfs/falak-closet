/**
 * clientIp.ts — server-side client IP + block-list check.
 * The IP is read from proxy headers, never from the request body (the body is attacker-controlled).
 */
import { prisma } from '@/lib/prisma';

export function getClientIp(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    ''
  );
}

/** True when `ip` is on the BlockedIp list. Empty/unknown IPs are never blocked. */
export async function isIpBlocked(ip: string): Promise<boolean> {
  if (!ip) return false;
  try {
    return Boolean(await prisma.blockedIp.findUnique({ where: { ip }, select: { id: true } }));
  } catch (err) {
    console.error('[isIpBlocked]', err);
    return false;
  }
}
