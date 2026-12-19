import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { isAdminAuthenticated } from '@/lib/session';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

// Allow-lists keep the number of variants (and resize CPU) bounded.
const WIDTHS = [64, 128, 256, 384, 640, 828, 1080, 1200, 1920];
const QUALITIES = [60, 75, 85];
// s-maxage lets the CDN keep the response, so repeat views never reach the function.
const CACHE_CONTROL = 'public, max-age=31536000, s-maxage=31536000, immutable';

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;

    // Fast check for valid 24-character hexadecimal MongoDB ObjectId
    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return new Response('Invalid image ID', { status: 400 });
    }

    const query = new URL(req.url).searchParams;
    const requestedW = Number(query.get('w'));
    const width = requestedW > 0 ? WIDTHS.find((w) => w >= requestedW) ?? WIDTHS[WIDTHS.length - 1] : null;
    const requestedQ = Number(query.get('q'));
    const quality = QUALITIES.includes(requestedQ) ? requestedQ : 75;
    const etag = width ? `"${id}-${width}-${quality}"` : `"${id}"`;

    // Check ETag for fast client caching
    const ifNoneMatch = req.headers.get('if-none-match');
    if (ifNoneMatch === etag) {
      return new Response(null, { status: 304 });
    }

    const file = await prisma.uploadedFile.findUnique({
      where: { id },
      select: {
        id: true,
        filename: true,
        contentType: true,
        data: true,
        size: true,
      },
    });

    if (!file || !file.data) {
      return new Response('Image not found', { status: 404 });
    }

    let body: Uint8Array<ArrayBuffer> = new Uint8Array(file.data);
    let contentType = file.contentType || 'image/jpeg';
    // GIF, SVG and video are passed through untouched.
    let resized = false;
    if (width && /^image\/(webp|jpeg|png|avif)$/.test(contentType)) {
      try {
        body = new Uint8Array(
          await sharp(body).resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer()
        );
        contentType = 'image/webp';
        resized = true;
      } catch (err) {
        console.warn('[GET /api/images/[id]] resize failed, sending original:', err);
      }
    }

    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set('Content-Length', String(body.length));
    headers.set('Cache-Control', CACHE_CONTROL);
    headers.set('ETag', etag);
    const filename = file.filename || 'image.jpg';
    headers.set(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(resized ? filename.replace(/\.[^.]+$/, '.webp') : filename)}"`
    );

    return new Response(body, {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error('[GET /api/images/[id]]', err);
    return new Response('Server error', { status: 500 });
  }
}

export async function HEAD(req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;

    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return new Response(null, { status: 400 });
    }

    const file = await prisma.uploadedFile.findUnique({
      where: { id },
      select: {
        id: true,
        filename: true,
        contentType: true,
        size: true,
      },
    });

    if (!file) {
      return new Response(null, { status: 404 });
    }

    const headers = new Headers();
    headers.set('Content-Type', file.contentType || 'image/jpeg');
    headers.set('Content-Length', String(file.size));
    headers.set('Cache-Control', CACHE_CONTROL);
    headers.set('ETag', `"${file.id}"`);

    return new Response(null, {
      status: 200,
      headers,
    });
  } catch {
    return new Response(null, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 401 });
    }
    const { id } = await params;
    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return NextResponse.json({ success: false, error: 'Invalid image ID' }, { status: 400 });
    }

    await prisma.uploadedFile.delete({
      where: { id },
    }).catch(() => null);

    return NextResponse.json({ success: true, message: 'Image deleted' });
  } catch (err) {
    console.error('[DELETE /api/images/[id]]', err);
    return NextResponse.json({ success: false, error: 'Failed to delete' }, { status: 500 });
  }
}
