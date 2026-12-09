import React from 'react';
import { Metadata } from 'next';
import { pageMetadata, truncate, absoluteUrl } from '@/lib/seo';
import LivePromotionsClient from './LivePromotionsClient';
import { getActiveBannersSafe } from '@/lib/promotionBanners';
import { getFlashSaleProductsSafe } from '@/lib/products';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const banners = await getActiveBannersSafe();
  const banner = banners[0];

  return pageMetadata({
    title: banner?.title ? `${banner.title} – Live Offers` : 'Live Offers, Promo Codes & Flash Sales',
    description: truncate(
      `${banner?.subtitle ? `${banner.subtitle.replace(/[.!\s]+$/, '')}. ` : ''}Live promo codes, flash sales and seasonal discounts on premium hijabs at Falak Closet. Cash on delivery across Bangladesh.`,
      160
    ),
    path: '/live-promotions',
    cardTitle: banner?.title || 'Live offers',
    // A real banner photo, when the admin has uploaded one.
    image: banner?.bannerImage || undefined
  });
}

export default async function LivePromotionsPage() {
  const [banners, flashProducts] = await Promise.all([
    getActiveBannersSafe(),
    getFlashSaleProductsSafe()
  ]);

  const now = new Date();
  const futureBanners = banners.filter(
    (b) => b.isFlashSale && b.flashSaleEndsAt && new Date(b.flashSaleEndsAt) > now
  );
  
  const saleEndsAt = futureBanners.length > 0
    ? futureBanners.reduce((max, b) => {
        const endsAt = new Date(b.flashSaleEndsAt!).getTime();
        return endsAt > max ? endsAt : max;
      }, 0)
    : null;

  const saleEndsAtStr = saleEndsAt ? new Date(saleEndsAt).toISOString() : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SaleEvent',
        '@id': 'https://falakcloset.com/live-promotions#saleevent',
        'name': banners[0]?.title || 'Seasonal Offers at Falak Closet',
        'description': banners[0]?.subtitle || 'Active promotional coupons and flash discounts',
        'url': 'https://falakcloset.com/live-promotions',
        'image': absoluteUrl(banners[0]?.bannerImage),
        'startDate': now.toISOString(),
        'endDate': saleEndsAtStr || new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
      },
      {
        '@type': 'ItemList',
        '@id': 'https://falakcloset.com/live-promotions#itemlist',
        'name': 'Flash Sale Products',
        'numberOfItems': flashProducts.length,
        'itemListElement': flashProducts.map((prod, index) => ({
          '@type': 'ListItem',
          'position': index + 1,
          'item': {
            '@type': 'Product',
            'name': prod.name,
            'url': `https://falakcloset.com/product/${prod.slug}`,
            'image': absoluteUrl(prod.images?.[0]),
            'offers': {
              '@type': 'Offer',
              'price': prod.price,
              'priceCurrency': 'BDT',
              'availability': prod.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
            }
          }
        }))
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LivePromotionsClient
        banners={banners}
        flashProducts={flashProducts}
        saleEndsAt={saleEndsAtStr}
      />
    </>
  );
}
