'use client';

// Custom next/image loader: nothing goes through Vercel Image Optimization.
// DB uploads are resized by /api/images/[id], Cloudinary and Unsplash by their own CDNs.
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  const own = src.match(/\/api\/images\/[a-f\d]{24}(?=$|\?)/i);
  if (own) return `${own[0]}?w=${width}&q=${quality ?? 75}`;

  if (src.startsWith('https://res.cloudinary.com/')) {
    return src.replace('/upload/', `/upload/f_auto,q_${quality ?? 'auto'},c_limit,w_${width}/`);
  }

  if (src.startsWith('https://images.unsplash.com/')) {
    const url = new URL(src);
    url.searchParams.set('w', String(width));
    url.searchParams.set('q', String(quality ?? 75));
    url.searchParams.set('auto', 'format');
    return url.toString();
  }

  // Static files in /public are served as they are.
  return src;
}
