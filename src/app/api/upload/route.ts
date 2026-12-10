import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { HERO_IMAGE } from '@/lib/heroImage';

/**
 * Image & Media upload/delete endpoint.
 *
 * Uploads are stored directly in the MongoDB database (via Prisma `UploadedFile` model).
 * Images are served via `/api/images/[id]` from the same database.
 */

// Route handlers are dynamic by default in Next 16 — keep uploads uncached.
export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB per image (MongoDB max BSON doc is 16 MB)
const MAX_VIDEO_BYTES = 15 * 1024 * 1024; // 15 MB per video
const MAX_DIMENSION = 2000; // longest edge after resize
const WEBP_QUALITY = 82;
const FOLDER_RE = /^[a-z0-9/_-]{1,60}$/;

/** Public origin for absolute image URLs (env first, then proxy headers, then request). */
function publicOrigin(req: Request): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (env) return env;
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (host) {
    const proto = req.headers.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
    return `${proto.split(',')[0]}://${host.split(',')[0]}`;
  }
  return new URL(req.url).origin;
}

/** Normalize the logical storage folder without allowing arbitrary input. */
function safeFolder(raw: unknown): string {
  const hint = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!hint || !FOLDER_RE.test(hint)) return 'uploads';
  return hint;
}

/**
 * Auto-rotate (EXIF), downscale to MAX_DIMENSION, strip metadata and re-encode
 * to WebP. GIF/SVG pass through untouched (animation / vector). Falls back to
 * the original bytes if sharp cannot decode the file.
 */
async function optimizeImage(
  input: Buffer,
  mime: string,
  folder = ''
): Promise<{ data: Buffer; contentType: string; width: number | null; height: number | null; ext: string }> {
  if (mime === 'image/gif' || mime === 'image/svg+xml') {
    return { data: input, contentType: mime, width: null, height: null, ext: mime.split('/')[1].replace('+xml', '') };
  }
  try {
    const { data, info } = await sharp(input, { failOn: 'none' })
      .rotate()
      .resize(
        // Homepage slides are always stored at one fixed size; the admin cropper
        // already exports it, so this only trims uploads made another way.
        folder === 'hero'
          ? { width: HERO_IMAGE.width, height: HERO_IMAGE.height, fit: 'cover', position: 'centre' }
          : { width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true }
      )
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    // Keep the original if re-encoding somehow made it larger.
    if (data.length >= input.length && mime === 'image/webp') {
      return { data: input, contentType: mime, width: info.width, height: info.height, ext: 'webp' };
    }
    return { data, contentType: 'image/webp', width: info.width, height: info.height, ext: 'webp' };
  } catch (err) {
    console.warn('[upload] sharp optimize failed, storing original:', err);
    return { data: input, contentType: mime, width: null, height: null, ext: mime.split('/')[1] || 'jpeg' };
  }
}

interface UploadResult {
  url: string;
  secureUrl: string;
  publicId: string;
  width: number | null;
  height: number | null;
  format: string;
  bytes: number;
}

// ─── POST /api/upload — multipart/form-data { file | files[], folder? } ──────
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Expected multipart/form-data' },
      { status: 400 }
    );
  }

  const folder = safeFolder(form.get('folder'));
  const origin = publicOrigin(req);

  const files = [...form.getAll('file'), ...form.getAll('files')].filter(
    (f): f is File => f instanceof File
  );
  if (files.length === 0) {
    return NextResponse.json(
      { success: false, error: 'No media file provided' },
      { status: 400 }
    );
  }

  const results: UploadResult[] = [];
  for (const file of files) {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { success: false, error: `"${file.name}" is not a supported image or video`, uploaded: results },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          success: false,
          error: `"${file.name}" exceeds the 15 MB database document limit`,
          uploaded: results,
          results,
        },
        { status: 413 }
      );
    }

    try {
      const original = Buffer.from(await file.arrayBuffer());
      const opt = isImage
        ? await optimizeImage(original, file.type, folder)
        : { data: original, contentType: file.type, width: null, height: null, ext: file.type.split('/')[1] || 'mp4' };
      const buffer = Buffer.from(opt.data);
      const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
      const record = await prisma.uploadedFile.create({
        data: {
          filename: `${baseName}.${opt.ext}`,
          contentType: opt.contentType,
          data: buffer,
          size: buffer.length,
          folder,
        },
      });

      const url = `${origin}/api/images/${record.id}`;
      const format = opt.ext;

      results.push({
        url,
        secureUrl: url,
        publicId: record.id,
        width: opt.width,
        height: opt.height,
        format,
        bytes: buffer.length,
      });
    } catch (err) {
      console.error('[POST /api/upload] Database insert failed:', err);
      return NextResponse.json(
        {
          success: false,
          error: `Failed to save "${file.name}" to database`,
          uploaded: results,
          results,
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ success: true, results, uploaded: results }, { status: 201 });
}

// ─── DELETE /api/upload — body { publicId | url } ────────────────────────────
export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  const rawId =
    typeof body?.publicId === 'string'
      ? body.publicId.trim()
      : typeof body?.url === 'string'
      ? body.url.trim()
      : '';

  if (!rawId) {
    return NextResponse.json(
      { success: false, error: 'Missing publicId or url' },
      { status: 400 }
    );
  }

  // 1. Check if target is a database image (24-hex ObjectId or /api/images/[id])
  const objectIdMatch = rawId.match(/([a-f\d]{24})/i);
  if (objectIdMatch) {
    const fileId = objectIdMatch[1];
    try {
      await prisma.uploadedFile.delete({ where: { id: fileId } });
    } catch {
      // Ignore not found or already deleted
    }
    return NextResponse.json({ success: true, result: 'ok' });
  }

  return NextResponse.json({ success: true, result: 'ok' });
}
