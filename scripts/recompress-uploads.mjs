// Re-encode old DB uploads (UploadedFile) to <=2000px WebP.
// Usage: node scripts/recompress-uploads.mjs          (dry run, writes nothing)
//        node scripts/recompress-uploads.mjs --apply  (updates records in place)
// Same id is kept, so existing /api/images/<id> URLs keep working.
import 'dotenv/config';
import sharp from 'sharp';
import { PrismaClient } from '@prisma/client';

const apply = process.argv.includes('--apply');
const prisma = new PrismaClient();
let saved = 0, changed = 0, skipped = 0;

const files = await prisma.uploadedFile.findMany({
  select: { id: true, contentType: true, size: true, filename: true },
});
for (const f of files) {
  const ct = f.contentType || '';
  if (!ct.startsWith('image/') || ct === 'image/gif' || ct === 'image/svg+xml') { skipped++; continue; }
  const full = await prisma.uploadedFile.findUnique({ where: { id: f.id }, select: { data: true } });
  if (!full?.data) { skipped++; continue; }
  try {
    const out = await sharp(full.data, { failOn: 'none' })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
    if (out.length >= full.data.length * 0.95) { skipped++; continue; }
    saved += full.data.length - out.length;
    changed++;
    console.log(`${apply ? 'UPDATE' : 'would update'} ${f.id}: ${(full.data.length / 1024) | 0}KB -> ${(out.length / 1024) | 0}KB`);
    if (apply) {
      await prisma.uploadedFile.update({
        where: { id: f.id },
        data: {
          data: out,
          size: out.length,
          contentType: 'image/webp',
          filename: (f.filename || 'image').replace(/\.[^.]+$/, '') + '.webp',
        },
      });
    }
  } catch (e) {
    console.warn('skip', f.id, e.message);
    skipped++;
  }
}
console.log(`${apply ? 'Done' : 'Dry run'}: ${changed} changed, ${skipped} skipped, ${(saved / 1048576).toFixed(1)} MB ${apply ? 'saved' : 'would be saved'}`);
await prisma.$disconnect();
