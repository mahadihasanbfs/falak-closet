import { ImageResponse } from 'next/og';
import { getProductBySlugOrId } from '@/lib/products';
import { absoluteUrl } from '@/lib/seo';

// Rendered per product on demand; CDNs and social apps cache the PNG.
export const runtime = 'nodejs';

const BROWN = '#2B2112';
const GOLD = '#C99A2E';
const LIGHT_GOLD = '#F4DE9A';
const IVORY = '#FBF6E9';

/** Satori only decodes PNG/JPEG/GIF. Fetch ourselves so a bad image degrades to a text card, not a 500. */
async function loadPhoto(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') || '').split(';')[0];
    if (!['image/png', 'image/jpeg', 'image/gif'].includes(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const origin = new URL(request.url).origin;
  const colorQuery = new URL(request.url).searchParams.get('color') || '';

  let product = null;
  try {
    product = await getProductBySlugOrId(slug);
  } catch {
    product = null;
  }
  if (!product) return Response.redirect(`${origin}/og/default`, 302);

  const color = colorQuery ? product.colors?.find((c) => c.name.toLowerCase() === colorQuery.toLowerCase()) : undefined;
  let imageRef = product.images?.[0];
  if (color) {
    if (color.images?.[0]) imageRef = color.images[0];
    else if (typeof color.imageIndex === 'number' && product.images?.[color.imageIndex]) imageRef = product.images[color.imageIndex];
  }
  // Relative uploads resolve against the origin that served this request.
  const photoUrl = imageRef?.startsWith('/') ? `${origin}${imageRef}` : absoluteUrl(imageRef);
  const photo = await loadPhoto(photoUrl);

  // The shared colour decides the price and stock shown on the card.
  const colorVars = color ? (product.variations || []).filter((v) => !v.isHidden && v.colorName.toLowerCase() === color.name.toLowerCase()) : [];
  const colorPrice = colorVars.map((v) => v.priceOverride || v.price).find((x): x is number => typeof x === 'number' && x > 0);
  const colorOriginal = colorVars.map((v) => v.originalPrice).find((x): x is number => typeof x === 'number' && x > 0);
  const colorStock = colorVars.length ? colorVars.reduce((n, v) => n + (v.stock ?? 0), 0) : undefined;
  const price = colorPrice ?? (product.price || 0);
  const original = colorOriginal ?? (product.originalPrice || 0);
  const pct = original > price && price > 0 ? Math.round(((original - price) / original) * 100) : 0;
  const soldOut = (colorStock ?? product.stock ?? 0) <= 0;
  // Keep the chosen colour in view even when it would fall past the 8th dot.
  const all = product.colors || [];
  const swatches = color ? [color, ...all.filter((c) => c.name !== color.name)].slice(0, 8) : all.slice(0, 8);
  const name = product.name.length > 62 ? `${product.name.slice(0, 60)}…` : product.name;
  const nameSize = color ? (name.length > 40 ? 38 : 44) : name.length > 40 ? 42 : 50;
  const perks = [product.freeDeliveryQuantity && product.freeDeliveryQuantity > 0 ? `Free delivery ${product.freeDeliveryQuantity}+` : '', 'Cash on delivery'].filter(Boolean);

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: IVORY }}>
        {/* Photo */}
        <div style={{ width: 630, height: 630, display: 'flex', position: 'relative', background: '#F3ECDA' }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" width={630} height={630} style={{ width: 630, height: 630, objectFit: 'cover' }} />
          ) : (
            <div style={{ width: 630, height: 630, display: 'flex', alignItems: 'center', justifyContent: 'center', color: GOLD, fontSize: 64, letterSpacing: 10 }}>FALAK</div>
          )}
          {(soldOut || pct > 0) && (
            <div style={{ position: 'absolute', left: 0, top: 36, display: 'flex', background: soldOut ? BROWN : GOLD, color: soldOut ? LIGHT_GOLD : BROWN, fontSize: 26, fontWeight: 700, letterSpacing: 4, padding: '10px 24px' }}>
              {soldOut ? 'SOLD OUT' : `-${pct}%`}
            </div>
          )}
        </div>

        {/* Details */}
        <div style={{ width: 570, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '40px 52px 36px', borderLeft: `6px solid ${GOLD}` }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', color: GOLD, fontSize: 24, letterSpacing: 8, fontWeight: 700 }}>FALAK CLOSET</div>
            <div style={{ display: 'flex', width: 72, height: 3, background: GOLD, marginTop: 18 }} />
            <div style={{ display: 'flex', color: BROWN, fontSize: nameSize, fontWeight: 700, lineHeight: 1.15, marginTop: 26 }}>{name}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {color && (
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
                <div style={{ display: 'flex', width: 30, height: 30, borderRadius: 15, background: color.hex || '#ddd', border: `3px solid ${BROWN}`, marginRight: 12 }} />
                <div style={{ display: 'flex', color: BROWN, fontSize: 28 }}>{`Colour: ${color.name}`}</div>
              </div>
            )}
            {swatches.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 18 }}>
                {swatches.map((c) => {
                  const on = color?.name === c.name;
                  return (
                    <div key={c.name} style={{ display: 'flex', width: on ? 40 : 32, height: on ? 40 : 32, borderRadius: 20, background: c.hex || '#ddd', border: on ? `4px solid ${BROWN}` : '2px solid #00000022', marginRight: 12 }} />
                  );
                })}
                {all.length > 8 && <div style={{ display: 'flex', color: '#00000088', fontSize: 22 }}>{`+${all.length - 8}`}</div>}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', color: BROWN, fontSize: 68, fontWeight: 800, lineHeight: 1 }}>{`BDT ${price}`}</div>
              {pct > 0 && <div style={{ display: 'flex', color: '#00000066', fontSize: 30, textDecoration: 'line-through', marginLeft: 20, marginBottom: 8 }}>{`${original}`}</div>}
            </div>
            <div style={{ display: 'flex', marginTop: 20 }}>
              {perks.map((p) => (
                <div key={p as string} style={{ display: 'flex', background: BROWN, color: LIGHT_GOLD, fontSize: 20, height: 42, alignItems: 'center', whiteSpace: 'nowrap', flexShrink: 0, padding: '0 16px', marginRight: 10 }}>{p}</div>
              ))}
            </div>
            <div style={{ display: 'flex', color: '#00000088', fontSize: 22, marginTop: 18 }}>falakcloset.com</div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' }
    }
  );
}
