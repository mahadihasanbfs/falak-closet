import React from 'react';
import { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import TrackClient from './TrackClient';

// Dynamic Open Graph & Metadata Generator for Order Tracking Page
// Order details are personal, so this page is never indexed and never repeats an order number in a link preview.
export const metadata: Metadata = pageMetadata({
  title: 'Track Your Order',
  description: 'Enter your order number to see live delivery status, your items and your receipt. Falak Closet delivers across Bangladesh.',
  path: '/track',
  cardTitle: 'Track your order',
  noindex: true
});

export default function TrackPage() {
  return <TrackClient />;
}
