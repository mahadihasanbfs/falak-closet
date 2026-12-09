import React from 'react';
import { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import AccountClient from './AccountClient';
import { getSessionUser } from '@/lib/session';

export const metadata: Metadata = pageMetadata({
  title: 'My Account & Orders',
  description:
    'Sign in to see your Falak Closet orders, track parcels, manage saved addresses and your wishlist.',
  path: '/account',
  cardTitle: 'My account',
  noindex: true
});

export default async function AccountPage() {
  const user = await getSessionUser();
  return <AccountClient initialUser={user} />;
}
