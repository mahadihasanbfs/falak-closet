// For public reads that ask with "?cdn=1": the CDN answers for 5 minutes without running
// the function. Admin screens call the same routes without it and always get fresh data.
export function cdnCacheHeaders(req: Request): HeadersInit | undefined {
  if (new URL(req.url).searchParams.get('cdn') !== '1') return undefined;
  return { 'Vercel-CDN-Cache-Control': 'max-age=300, stale-while-revalidate=3600' };
}
