import React, { Suspense } from 'react';
import { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import CheckoutClient from './CheckoutClient';

export const metadata: Metadata = pageMetadata({
  title: 'Secure Checkout',
  description:
    'Complete your Falak Closet order with Cash on Delivery or bKash. Fast delivery across Bangladesh.',
  path: '/checkout',
  cardTitle: 'Checkout',
  noindex: true
});

export default function CheckoutPage() {
  return (
    <Suspense>
      <CheckoutClient />
    </Suspense>
  );
}
