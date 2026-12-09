import type { Metadata, Viewport } from 'next';
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from '@/lib/seo';
import { Playfair_Display, Inter, Hind_Siliguri } from 'next/font/google';
import { Suspense } from 'react';
import TopProgressBar from '@/components/ui/TopProgressBar';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { AnalyticsProvider } from '@/context/AnalyticsContext';
import { ToastProvider } from '@/components/ui/Toast';
import { ScrollToTop } from '@/components/ScrollToTop';
import { Header } from '@/components/header/Header';
import { Footer } from '@/components/footer/Footer';
import { MobileBottomNav } from '@/components/header/MobileBottomNav';
import { WhatsAppWidget } from '@/components/ui/WhatsAppWidget';
import { getOrganizationSchema, getWebSiteSchema } from '@/lib/schema';
import { getSiteIdentitySafe, getAnnouncementSafe } from '@/lib/siteSettings';
import { AnnouncementBar } from '@/components/header/AnnouncementBar';
import { FacebookPixel } from '@/components/analytics/FacebookPixel';
import { GoogleTagManager } from '@/components/analytics/GoogleTagManager';
import { getProductsSafe } from '@/lib/products';
import { SpeedInsights } from "@vercel/speed-insights/next"
import { Analytics } from "@vercel/analytics/next"
const playfair = Playfair_Display({
  variable: '--font-serif',
  subsets: ['latin'],
  display: 'swap'
});

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin'],
  display: 'swap'
});

const hindSiliguri = Hind_Siliguri({
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-bengali',
  subsets: ['bengali', 'latin'],
  display: 'swap'
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  verification: {
    google: 'dXJF0r19c0PtwgQp2EPUUFT4J8aDa7JpFCO2RQDKedk',
  },
  title: {
    default: 'Falak Closet | Premium Hijabs for Muslim Women in Bangladesh (৳ BDT)',
    template: '%s | Falak Closet'
  },
  description: 'Shop premium hijabs in silk, chiffon and jersey, in every colour, for everyday wear and special occasions. Made for Muslim women in Bangladesh. Cash on delivery and fast nationwide delivery.',
  keywords: [
    'Falak Closet',
    'Hijab Bangladesh',
    'Hijab price in Bangladesh',
    'Silk Hijab',
    'Chiffon Hijab',
    'Jersey Hijab',
    'Party Wear Hijab',
    'Hijab Shop Dhaka',
    'Modest Fashion Bangladesh'
  ],
  category: 'fashion',
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: 'Falak Closet Modest Fashion',
  formatDetection: { telephone: true, email: false, address: false },
  manifest: '/site.webmanifest',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1
    }
  },
  // No site-wide canonical here: a child page that forgot its own would
  // announce itself as a duplicate of the home page. Each page sets its own.
  openGraph: {
    title: 'Falak Closet | Premium Hijabs for Muslim Women',
    description: 'Premium silk, chiffon and jersey hijabs in every colour. Cash on delivery across Bangladesh.',
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [{ ...DEFAULT_OG_IMAGE, alt: 'Falak Closet – Premium Hijabs' }],
    locale: 'en_US',
    type: 'website'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Falak Closet | Premium Hijabs',
    description: 'Premium hijabs for Muslim women in Bangladesh.',
    images: [DEFAULT_OG_IMAGE.url]
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32', type: 'image/x-icon' },
      { url: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png'
  }
};

export const viewport: Viewport = {
  themeColor: '#2B2112',
  width: 'device-width',
  initialScale: 1
};

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Admin-configured contact identity (Settings → Site Identity) feeds both
  // the Organization JSON-LD and the Footer — one source, cached & tagged.
  const siteIdentity = await getSiteIdentitySafe();
  const announcement = await getAnnouncementSafe();
  const orgSchema = getOrganizationSchema(siteIdentity);
  const webSiteSchema = getWebSiteSchema();

  // Read the catalog here rather than in each page: the Header search and the
  // cart both need it, so seeding the provider once means every route ships
  // products in its initial HTML instead of fetching them after hydration.
  // The read is `unstable_cache`d and tagged, so this is one shared query.
  const { products, error: productsError } = await getProductsSafe();

  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable} ${hindSiliguri.variable}`} suppressHydrationWarning>
      <head>
        {/* Fonts are self-hosted via next/font (Playfair, Inter, Hind Siliguri) —
            no Google Fonts <link> is needed. A previous link to the (non-Google-Fonts)
            Kalpurush family 404'd with a text/html body and logged MIME-type
            console errors on every page load. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteSchema) }}
        />
      </head>
      <body className="bg-[#FAFAFA] text-stone-900 antialiased selection:bg-[#2B2112] selection:text-white" suppressHydrationWarning>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <ScrollToTop />
        <FacebookPixel />
        <GoogleTagManager />
        <AnalyticsProvider>
          <ToastProvider>
            <CartProvider initialProducts={products} initialProductsError={productsError} initialAnnouncement={announcement}>
              <div className="flex flex-col min-h-screen">
                <AnnouncementBar announcement={announcement} />
                <Header />
                <main className="flex-1">{children}</main>
                <Footer identity={siteIdentity} />
                <MobileBottomNav />
                <WhatsAppWidget whatsappNumber={siteIdentity.whatsapp} contactPhone={siteIdentity.contactPhone} />
              </div>
            </CartProvider>
          </ToastProvider>
        </AnalyticsProvider>

        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
