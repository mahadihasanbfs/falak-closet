import React from 'react';
import { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import CartClient from './CartClient';

export const metadata: Metadata = pageMetadata({
  title: 'Your Shopping Cart',
  description:
    'Review the hijabs in your cart, apply a promo code and see your delivery charge before you check out. Cash on Delivery across Bangladesh.',
  path: '/cart',
  cardTitle: 'Your cart',
  noindex: true
});

export default function CartPage() {
  return <CartClient />;
}
