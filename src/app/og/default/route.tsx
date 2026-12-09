import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';

const BROWN = '#2B2112';
const GOLD = '#C99A2E';
const LIGHT_GOLD = '#F4DE9A';

/** Brand card used for the home page, collections and any page without its own picture. */
export async function GET(request: Request) {
  const title = new URL(request.url).searchParams.get('title');
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: BROWN, border: `14px solid ${GOLD}`, color: LIGHT_GOLD }}>
        <div style={{ display: 'flex', fontSize: 28, letterSpacing: 14, color: GOLD, fontWeight: 700 }}>HIJABS · BANGLADESH</div>
        <div style={{ display: 'flex', fontSize: title ? 78 : 140, letterSpacing: title ? 4 : 22, fontWeight: 800, marginTop: 28, textAlign: 'center', padding: '0 80px' }}>
          {title ? title.slice(0, 48) : 'FALAK'}
        </div>
        {!title && <div style={{ display: 'flex', fontSize: 46, letterSpacing: 40, color: GOLD, marginTop: 4 }}>CLOSET</div>}
        <div style={{ display: 'flex', width: 220, height: 3, background: GOLD, marginTop: 40 }} />
        <div style={{ display: 'flex', fontSize: 34, color: '#FBF6E9', marginTop: 34 }}>Silk · Chiffon · Jersey · Cash on delivery</div>
        <div style={{ display: 'flex', fontSize: 26, color: GOLD, marginTop: 18 }}>falakcloset.com</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' } }
  );
}
