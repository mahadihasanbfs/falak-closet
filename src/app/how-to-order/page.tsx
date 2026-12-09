import React from 'react';
import { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import HowToOrderClient from './HowToOrderClient';

export const metadata: Metadata = pageMetadata({
  title: 'How to Order & Customer FAQ',
  description:
    'Order from Falak Closet in minutes: pick your design, choose colour and size, confirm with Cash on Delivery or bKash. Sizing help, delivery and exchange FAQs.',
  path: '/how-to-order',
  cardTitle: 'How to order'
});

export default function HowToOrderPage() {
  return <HowToOrderClient />;
}
