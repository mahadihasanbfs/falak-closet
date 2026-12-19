import { Metadata } from 'next';
import ProductDetailPage from '../../page';
import { productMetadata } from '../../productMetadata';

// The same product page with one colour's photo and price in the share preview.
// Reached as /product/<slug>?color=<name> (rewrite in next.config.ts).
export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; color: string }> }): Promise<Metadata> {
  const { slug, color } = await params;
  let name = color;
  try {
    name = decodeURIComponent(color);
  } catch {
    // keep the raw value
  }
  return productMetadata(slug, name);
}

export default ProductDetailPage;
