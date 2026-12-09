# Falak Closet — Complete System Guide (A to Z)

Audience: a new team that must run, operate and maintain the store without extra hand-holding.
Scope: every admin module, every storefront flow, how data moves between them, and how to run the project.

> Verified against the code on branch `main` (Next.js 16.3, React 19, Prisma 6.19, MongoDB).
> Where something is a known problem it is marked **⚠ KNOWN ISSUE** and collected in section 15.

---

## Table of contents

1. What the system is
2. Run the project (local setup)
3. Architecture and folder map
4. Data model (database collections)
5. Authentication and access control
6. Storefront (customer side) — page by page
7. Admin panel — module by module
   - 7.1 Dashboard
   - 7.2 Orders
   - 7.3 Customers
   - 7.4 Products (All Products)
   - 7.5 Categories
   - 7.6 Reviews
   - 7.7 Discount Codes (Promotions)
   - 7.8 Promo Banners
   - 7.9 Homepage Slider
   - 7.10 Landing Pages
   - 7.11 Finances
   - 7.12 Reports (Analytics)
   - 7.13 Security
   - 7.14 Store Settings
   - 7.15 Delivery Zones
   - 7.16 POS / "New Order"
8. Order lifecycle (the core flow)
9. Shipping fee rules
10. Pathao courier integration
11. Real-time layer (Socket.IO)
12. Caching and revalidation
13. Images and media
14. How modules connect (dependency map)
15. Known issues and security gaps
16. Daily operating playbooks
17. Troubleshooting
18. API reference
19. Environment variables

---

## 1. What the system is

Falak Closet is a single Next.js application that contains three things:

| Part | URL | Who uses it |
|---|---|---|
| Storefront | `/`, `/shop`, `/product/[slug]`, `/cart`, `/checkout`, `/track`, `/account` … | Customers (guests or signed in) |
| Admin panel | `/admin/*` | Shop owner / staff |
| API | `/api/*` | Both of the above (and Pathao webhooks) |

Plus one separate process: the **Socket.IO server** (`socket-server.js`, port 3001) used to push live order/product/settings updates to the admin panel.

Data lives in **MongoDB** (via Prisma). Images and videos are also stored in MongoDB (not on Cloudinary — see section 13). Delivery is done through **Pathao Courier** (Bangladesh). Currency is BDT (৳).

---

## 2. Run the project (local setup)

### 2.1 Prerequisites

- Node.js 18+ (this machine runs v26.7.0) and npm 9+.
- A MongoDB connection string (Atlas or local).
- Optional: Pathao merchant credentials (courier features fall back to mock data without them).

### 2.2 First-time setup

```bash
cd falak-closet
npm install            # also runs `prisma generate` (postinstall)
cp .env.example .env   # then edit the values — see section 19
npx prisma db push     # create/sync collections and indexes in MongoDB
```

Prisma config lives in `prisma.config.ts` and the schema in `src/prisma/schema.prisma` (not the default `prisma/` folder).

### 2.3 Start the servers

Two terminals:

```bash
npm run dev      # storefront + admin + API  → http://localhost:3000
npm run socket   # real-time server          → http://localhost:3001  (health: /health)
```

The socket server is optional. Without it everything works, but the admin panel will not get live order alerts or cross-tab sync; refresh to see new data.

Both were started and verified on this machine: `GET /` returned 200 and `GET :3001/health` returned `{"status":"ok"}`.

### 2.4 First admin login

1. Open `http://localhost:3000/admin`.
2. Log in with `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `.env`. There is no fallback: if these are unset, login returns 503.
3. A signed cookie `__flk_sys_auth_v3` is set (valid 365 days).

### 2.5 Seed demo data (optional, empty DB only)

```bash
curl -X POST http://localhost:3000/api/seed            # seeds products, categories, coupons only if the collections are empty
curl -X POST "http://localhost:3000/api/seed?reset=true"  # DELETES all products, promotions, categories first
```

These routes require an admin cookie (the proxy blocks mutations without it), so run them from the logged-in browser (DevTools console `fetch('/api/seed',{method:'POST'})`) or pass the cookie to curl. Orders and users are never touched.

### 2.6 Other commands

| Command | Purpose |
|---|---|
| `npm run build` | `prisma generate` + production build |
| `npm run start` | Run the production build |
| `npm run lint` | ESLint |
| `node scripts/recompress-uploads.mjs` | Utility to recompress stored uploads |

### 2.7 Important: which database are you on?

`.env` has a single `DATABASE_URL`. The code has no separate dev/prod switch. Running locally with the production URL means every test order, product edit and delete is **live**. Use a separate MongoDB database for development.

### 2.8 Next.js 16 notes

`AGENTS.md` warns that this Next.js version has breaking changes. Examples already present in this repo: route protection is in `src/proxy.ts` (formerly `middleware.ts`), `revalidateTag(tag, 'max')` needs a second argument, and route handlers are dynamic by default. Read `node_modules/next/dist/docs/` before changing framework-level code.

---

## 3. Architecture and folder map

```
falak-closet/
├── socket-server.js            Standalone Socket.IO + HTTP /broadcast relay (port 3001)
├── prisma.config.ts            Points Prisma at src/prisma/schema.prisma
├── next.config.ts              Image domains, formats, cache TTL
├── src/
│   ├── proxy.ts                Route protection (admin pages, admin API, customer API, admin-only mutations)
│   ├── prisma/schema.prisma    Database schema (MongoDB)
│   ├── app/
│   │   ├── page.tsx, HomeClient.tsx     Homepage
│   │   ├── shop/, product/[slug]/, cart/, checkout/, track/, account/
│   │   ├── landing/[slug]/              Per-product campaign page
│   │   ├── live-promotions/             Active promo banners page
│   │   ├── how-to-order/, shipping/, returns/, privacy/, terms/
│   │   ├── admin/                       Admin pages (one folder per sidebar item)
│   │   └── api/                         All REST endpoints (section 18)
│   ├── components/
│   │   ├── admin/                       Admin tabs, modals, POS, dashboard widgets
│   │   ├── home/ header/ footer/ product/ cart/ account/ receipt/ ui/ analytics/
│   ├── context/
│   │   ├── CartContext.tsx              Cart, orders, coupon, settings, products (storefront brain)
│   │   └── AnalyticsContext.tsx         Facebook Pixel / GTM events
│   ├── lib/                             Server + shared logic (orders, products, shipping, sessions…)
│   └── data/                            Seed/default data (products, categories, promotions, colors)
└── skills/SKILLS.md                     Engineering rules for AI agents working on courier code
```

Rendering model: storefront pages are Server Components that read cached data (`unstable_cache`, tagged), and hand it to `*Client.tsx` components. Admin pages are client-driven: `AdminDashboardContext` loads data over the API and keeps it live via sockets.

---

## 4. Data model (MongoDB collections)

All defined in `src/prisma/schema.prisma`. Ids are Mongo ObjectIds. Many newer fields are optional on purpose so old documents stay readable.

| Collection | Purpose | Key fields |
|---|---|---|
| `User` | Customer accounts and auto-created customer profiles | `email` (unique), `phone`, `name`, `district`, `fullAddress`, `passwordHash`, `resetOtp`, `cart[]`, `wishlist[]`, `ip`, `isBlocked` |
| `Product` | Catalog item | `slug` (unique), `name`, `code`, `category`, `subCategory`, `price`, `buyingPrice`, `originalPrice`, `stock`, `colors[]`, `sizes[]`, `variations[]`, `images[]`, `reviewsList[]`, `tierDiscounts[]`, `freeDeliveryQuantity`, `weight`, `videoUrl`, `landingDiscountPercentage`, flags `isNewArrival` / `isBestSeller` / `isFlashSale` |
| `Category` | Shop-by-category and shop-by-occasion groups | `name`, `slug`, `type` (`category` or `occasion`), `icon`, `image`, `isFeatured`, `sortOrder`, `subCategories[]` |
| `Order` | A customer order | `orderNumber` (`FLK-12345`, unique), `items[]` (product snapshot), `subtotal`, `discount`, `shippingFee`, `total`, `status`, `shippingAddress{}`, `paymentMethod`, `paymentStatus`, `paymentTrxId`, `paymentSenderNumber`, `promoCode`, `consignmentId`, `courierStatus`, `courierDeliveryFee`, `userEmail`, `userIp` |
| `Promotion` | Discount code | `code` (unique), `discountType` (`percentage`/`fixed`), `discountValue`, `minSpend`, `maxDiscount`, `usageLimit`, `usedCount`, `expiryDate`, `status` (`Active`/`Expired`/`Disabled`) |
| `PromotionBanner` | Marketing banner / flash sale card | `title`, `subtitle`, `discountBadge`, `code`, `bannerImage`, `categoryFilter`, `minSpend`, `isFlashSale`, `flashSaleEndsAt`, `isActive`, `sortOrder` |
| `HeroSlide` | Homepage carousel slide | `tag`, `title`, `subtitle`, `ctaText`, `ctaLink`, `image`, `isActive`, `sortOrder` |
| `DeliveryZone` | Admin-defined delivery areas | `name`, `charge`, `etaDays`, `isActive`, `sortOrder`, `subAreas[]` |
| `SiteSetting` | Key/value JSON settings | keys: `store`, `site`, `value-props`, `announcement`, `payment` |
| `FinanceTransaction` | Manual income/expense entries | `title`, `type` (`INCOME`/`EXPENSE`), `category`, `amount`, `date`, `notes` |
| `BlockedIp` | Blocked IP list | `ip` (unique), `reason`, `blockedBy`, `blockedAt` |
| `UploadedFile` | Image/video bytes | `filename`, `contentType`, `data` (Bytes), `size`, `folder` |

Embedded types worth knowing:

- **ProductVariation** — one row per colour × size: `colorName`, `colorHex`, `size`, `stock`, `price`, `buyingPrice`, `originalPrice`, `priceOverride`, `imageUrl`, `isHidden`. When variations exist, they override product-level price and stock.
- **OrderItem.product** — a full JSON snapshot of the product at purchase time, so later price edits never change historical orders.
- **ProductReview** — lives inside `Product.reviewsList`; `status` is `pending` or `approved` (missing = approved).

Order status is a plain string (not an enum) because values contain spaces.

---

## 5. Authentication and access control

### 5.1 Two separate sessions

| | Customer | Admin |
|---|---|---|
| Cookie | `falak_session` | `__flk_sys_auth_v3` |
| Lifetime | 30 days | 365 days |
| Token | HMAC-SHA256 signed `payload.signature`, role `user` | same format, role `admin` |
| Login | `POST /api/auth/login` (email or phone + password) | `POST /api/admin/login` (env credentials) |
| Check | `getSessionUser()` in `lib/session.ts` | `isAdminAuthenticated()` |

Both cookies are `httpOnly`, `sameSite=lax`, `secure` in production. A customer token can never pass an admin check (role is inside the signed payload). Tokens are signed with `AUTH_SECRET`; if it is missing a hard-coded dev secret is used, so **set it in every real environment**.

Customer passwords use PBKDF2 (`lib/authCrypto.ts`); legacy hashes are upgraded on login.

### 5.2 What `src/proxy.ts` enforces

| Request | Rule |
|---|---|
| `/admin` | Always renders (it is the login gate) |
| `/admin/<anything>` | Redirect to `/admin?reason=session-required` without admin cookie |
| `/api/admin/*` | 401 unless admin cookie (except `login`, `logout`, `session`) |
| `/api/user/me*`, `/api/orders/mine` | 401 unless customer cookie |
| `/api/user/all`, `/api/customers` (all methods) | Admin only |
| `/api/user` (bare) | 404 |
| Mutations on `/api/products`, `/api/categories`, `/api/promotions` (except `/validate`), `/api/hero-slides`, `/api/delivery-zones`, `/api/settings`, `/api/security`, `/api/upload`, `/api/seed`, `/api/revalidate`; and `PATCH/PUT/DELETE /api/orders` | Admin only |
| Any `/api/*` opened as a browser page navigation | Redirected to `/` |
| Public on purpose | storefront pages, `GET` catalog APIs, `POST /api/orders` (guest checkout), `POST /api/reviews`-style review submit, `/api/promotions/validate`, `/api/user/reset-password`, `/api/shipping/pathao/*`, `/api/webhooks/pathao`, `/api/cron/pathao-sync` (own bearer secret) |

Proxy only checks the token signature and expiry; handlers such as orders and products re-check with `isAdminAuthenticated()` (defence in depth). Routes not on the list are unprotected unless the handler checks the session itself — check before adding a new admin endpoint.

---

## 6. Storefront (customer side) — page by page

| Page | File | What it does |
|---|---|---|
| Home `/` | `app/page.tsx`, `HomeClient.tsx` | Announcement bar, hero carousel (HeroSlide), category slider, new arrivals, best sellers, top rated, latest, all products, promo banner section, "why choose us" cards (SiteSetting `value-props`) |
| Shop `/shop` | `app/shop/` | Listing with category/sub-category/price/sort/search filters |
| Product `/product/[slug]` | `app/product/[slug]/` | Gallery, zoom, colour/size picker (VariantPicker), price by variation, tier (combo) discounts, free-delivery hint, reviews, add to cart / buy now, mobile bottom bar |
| Cart `/cart` + drawer | `CartClient.tsx`, `CartDrawer.tsx` | Quantity edit, coupon entry, delivery fee estimate |
| Checkout `/checkout` | `CheckoutClient.tsx` | Guest or signed-in. Collects name, phone, division/district, address, Pathao city/zone/area; payment method **Cash on Delivery** or **bKash Send Money (Manual)** (asks sender number + TrxID); shows computed shipping; creates the order |
| Track `/track` | `TrackClient.tsx` | Public lookup by order number or tracking number (`GET /api/orders?query=`) |
| Account `/account` | `AccountClient.tsx` | Sign in / sign up / forgot password; tabs for orders, wishlist, address |
| Landing `/landing/[slug]` | `LandingPageClient.tsx` | Single-product campaign page with video + offer price + order form |
| Live promotions `/live-promotions` | `LivePromotionsClient.tsx` | Shows active PromotionBanner rows, flash-sale countdowns |
| Static | `how-to-order`, `shipping`, `returns`, `privacy`, `terms` | Policy / help content |
| SEO | `sitemap.ts`, `robots.ts`, `lib/schema.ts` | Sitemap, robots, JSON-LD (Organization, WebSite, Product, Breadcrumb, FAQ) |
| Tracking | `components/analytics/*`, `context/AnalyticsContext.tsx` | Facebook Pixel, Google Tag Manager, Vercel Analytics / Speed Insights |

### 6.1 CartContext (the storefront brain)

`context/CartContext.tsx` (~1000 lines) holds: cart (persisted in `localStorage` key `falak_cart`; also synced to `User.cart` for signed-in users), applied coupon (`falak_coupon`), the shopper's own order history (`falak_my_orders`), products list, delivery zones, store settings (`/api/settings?key=store`), announcement (`/api/settings?key=announcement`), and `placeOrder()`.

### 6.2 What happens when a customer places an order

1. `CheckoutClient` builds an order payload (items as product snapshots, client-side subtotal, address, payment, optional promo code, Pathao ids).
2. `POST /api/orders` runs (details in section 8).
3. Response returns the saved order; the customer sees a confirmation and receipt.
4. A `new_order_alert` is pushed to the admin panel (sound + badge).

---

## 7. Admin panel — module by module

Shell: `app/admin/layout.tsx` wraps everything in `AdminDashboardProvider` (loads orders, products, promotions, categories; connects the socket), `AdminSidebar`, `AdminHeader`, and `ToastNotification`. `AdminLoginGate` shows the login form when `/api/admin/session` says no session.

Sidebar map (matches the menu you pasted):

| Section | Item | Route | Badge shown |
|---|---|---|---|
| Overview | Dashboard | `/admin` | — |
| Sales | Orders | `/admin/orders` | red count of orders needing action |
| Sales | Customers | `/admin/customers` | — |
| Products | All Products | `/admin/products` | total product count (e.g. 13) |
| Products | Categories | `/admin/categories` | — |
| Products | Reviews | `/admin/reviews` | — |
| Marketing | Discount Codes | `/admin/promotions` | active promo count (e.g. 3) |
| Marketing | Promo Banners | `/admin/banners` | — |
| Marketing | Homepage Slider | `/admin/hero` | — |
| Marketing | Landing Pages | `/admin/landing` | — |
| Business | Finances | `/admin/finances` | — |
| Business | Reports | `/admin/analytics` | — |
| Settings | Security | `/admin/security` | — |
| Settings | Store Settings | `/admin/settings` | — |
| (not in menu) | Delivery Zones | `/admin/delivery` | reachable by URL |
| Header button | **New Order** | modal | opens POS |

### 7.1 Dashboard (`/admin`, `OverviewTab`)

Five sub-views selected by tabs, with a period selector (Today, 7 days, 30 days, 90 days):

| Sub-view | What it shows |
|---|---|
| Summary | KPI cards with change vs previous period, auto-generated insights ("orders waiting", "low stock" …) that link to the relevant tab, live hero (today's numbers) |
| Sales | Trend chart, orders by status, top districts/payment methods |
| Customers | New vs returning, top spenders |
| Products & Stock | Best sellers, low-stock list (threshold `LOW_STOCK = 5`), stock forecast |
| Profit & Costs | Revenue − product cost (buying price) − courier fees − manual expenses = net profit |

Logic is in `lib/dashboardMetrics.ts`. Key rules:

- Orders in `Cancelled, Returned, Refunded, Refund Processing, Payment Failed, Failed Delivery` are **not revenue**.
- Stage groups: New (Pending, Confirmed, Payment Pending) → Preparing (Processing, Packed, Quality Checked, Ready for Shipment, On Hold) → In transit (Shipped, Out for Delivery) → Done (Delivered, Completed).
- Cost of goods uses variation `buyingPrice`, else product `buyingPrice`. **If buying prices are blank, profit will look too high.**

### 7.2 Orders (`/admin/orders`, `OrdersTab` + `OrderDetailsModal`)

Purpose: confirm, pack, ship and close customer orders.

**List view**
- Status pills with counts (computed across all orders) including a special pill **Unverified Payments** (bKash manual orders whose `paymentStatus` is still `Pending`).
- Search by order number, phone, name, district. Sort by date or total. Server pagination (`GET /api/orders?page&pageSize&status&query&sort&dir`).
- Stat cards: total orders, pending fulfilment, delivered, revenue.
- Bulk delete (up to 100) and CSV export.
- "Age" labels; orders older than 24 h in an early stage are flagged overdue (`lib/orderFlow.ts`).

**Order details modal** (actions)
- Stepper (Placed → Confirmed → Preparing → Shipped → Delivered).
- **Next-step button** — advances along the normal path: Pending → Confirmed → Processing → Packed → Ready for Shipment → Shipped → Delivered (`NEXT_STATUS`). Payment problems, holds and end states have no auto-next; a human picks the status.
- Manual status change to any of the 17 statuses.
- **Verify payment / Reject** — sets `paymentStatus` to `Verified` / `Rejected` (bKash manual). Check the TrxID against your bKash app before verifying.
- **Send to Pathao** — opens the dispatch form (recipient, address, Pathao city/zone/area, delivery type 48 normal / 12 on-demand, item type 1 document / 2 parcel, weight, COD amount). On success stores `consignmentId`, sets `courierStatus`, and sets order status to `Shipped`.
- **Refresh from Pathao** — pulls the live status for this order.
- WhatsApp / call links to the customer (`whatsappLink` handles `+880`).
- Print receipt (`ReceiptModal`, includes a QR code).
- Delete order.

**Statuses (17)** — `Pending, Confirmed, Processing, Packed, Ready for Shipment, Shipped, Out for Delivery, Delivered, Completed, Payment Pending, Payment Failed, Cancelled, Return Requested, Returned, Refund Processing, Refunded, Failed Delivery`.

**Stock side-effects** (automatic; see section 8.3): cancel/return/refund/payment-failed/failed-delivery puts stock back; moving out of those statuses takes it out again.

### 7.3 Customers (`/admin/customers`, `CustomersTab`, `/admin/products/[id]` shopper view)

Unified directory merging three collections: `User` + `Order` + `BlockedIp` (+ product prices for saved-cart value).

- Filters: All, VIP, Active, Blocked, Has cart. Sort by name, orders, spent.
- KPIs over all customers; search by name, phone, email, district, IP.
- Add a customer without an order (`POST /api/customers`): needs name + valid `01XXXXXXXXX` phone; the email becomes `<phone>@falakcloset.com`.
- Block/unblock a customer (sets `User.isBlocked`; a blocked user cannot log in and their session stops resolving) and block their IP.
- CSV export (page size up to 500).
- Customers are created **automatically** the first time someone orders (`POST /api/orders` upserts a `User` by email). Walk-in POS sales (`phone = "WALKIN"`) never create a profile.
- `app/admin/products/[id]/page.tsx` + `GET /api/admin/products/[id]/cart` show which customers currently hold a given product in their saved cart (useful for follow-up on high-intent buyers).

### 7.4 Products — All Products (`/admin/products`, `ProductsTab` + `ProductFormModal`)

**List**: server-paginated, filters by category, sub-category, stock (`all`, `in` ≥5, `low` 1–4, `out` 0), search, sort (newest, name, price, stock, rating); inline stock edits; show/hide; CSV; bulk actions.

**Add/Edit wizard (5 steps)**

1. **Basics** — name, code/SKU, category, sub-category, description. Slug is auto-generated and made unique (`resolveUniqueSlug`).
2. **Attributes & occasion** — occasion, material/fabric, season/weather, work type. These power storefront filters.
3. **Pricing, stock & offers** — selling price, original (strike-through) price, buying price (cost, for profit reports), stock, **free-delivery quantity** (buy N of this product → free shipping), **tier/combo discounts** (buy ≥ N → ৳ off), weight (kg, default 0.5, used for courier weight), flags New Arrival / Best Seller / Flash Sale.
4. **Colours, sizes & photos** — add colours with hex (can pick the hex from a photo via `ImageColorPickerModal`), upload photos per colour, then fill the **colour × size matrix**: per-row stock, price, buying price, original price, image, short details, and a **hide** toggle. Rows are de-duplicated by colour+size (`lib/variations.ts`).
5. **Features & care** — highlight bullets, care instructions; then Save/Publish.

Rules to remember:

- When variations exist, **total product stock = sum of variation stocks**, recalculated on every order and edit.
- Updates are partial (`PATCH`/`PUT` write only the fields sent), so a stock-only update cannot blank other fields.
- Saving busts the product cache and the home/shop/product/landing pages, and broadcasts `product_sync` to every open admin tab.
- Public API responses are passed through `sanitizeProductForPublic` — **buying price is hidden from customers**; admins receive the full record.
- Maintenance: `GET/POST /api/admin/maintenance/dedupe-variations` finds/fixes duplicate colour+size rows.

### 7.5 Categories (`/admin/categories`)

- Two kinds: **category** ("Shop by Category") and **occasion** ("Shop by Occasion"), set by `type`.
- Fields: name, slug, icon (Lucide icon name), description, image, featured flag, sort order, nested **sub-categories**.
- Featured categories appear in the home category slider; the header/menus read them through `useCategories`.
- Product `category` / `subCategory` are stored as **text names**, not ids. **Renaming a category does not rename the products**; edit the products too or they drop out of the category filter.
- `POST /api/categories/seed` loads defaults from `src/data/categories.ts`.

### 7.6 Reviews (`/admin/reviews`)

- Customers submit on the product page (`POST /api/products/[id]/reviews`): name 1–60 chars, rating 1–5, comment ≥5 chars, optional email/phone; one submission per IP per minute (in-memory throttle).
- New reviews are **`pending`** and invisible to shoppers until approved.
- Admin can filter pending / approved / all, approve, move back to pending, delete (`PATCH`/`DELETE /api/reviews`).
- Approving or deleting recalculates the product's public `rating` and `reviewCount` from approved reviews only, and refreshes the product page cache.

### 7.7 Discount Codes (`/admin/promotions`, `PromotionsTab` + `PromoFormModal`)

Fields: code (uppercase, unique), type (percentage or fixed), value, minimum spend, max discount cap (percentage only; 0 = no cap), usage limit, used count, expiry date, status (Active / Expired / Disabled).

Evaluation (`lib/promotions.ts`, one function used by both cart validation and order creation):

1. Status must be `Active`.
2. Not past expiry date.
3. `usedCount < usageLimit` (limit 0 = unlimited).
4. Subtotal ≥ minimum spend.
5. Percentage: `subtotal × value / 100`, capped by `maxDiscount`; fixed: `value`. Never more than the subtotal.

On checkout the server **re-validates the code and overwrites the client's discount**. If the code fails, the order is still placed with no discount and the response contains a `warning` message. When it succeeds, order creation and `usedCount + 1` run in one transaction.

### 7.8 Promo Banners (`/admin/banners`)

Marketing cards shown on the home page promo section and `/live-promotions`.
Fields: title, subtitle, discount badge text, linked coupon code, banner image, category filter, minimum spend, terms, flash-sale flag with end time (drives a countdown), active flag, sort order.
A banner is **display only**: it advertises a code but does not create one. Create the matching code under Discount Codes.

### 7.9 Homepage Slider (`/admin/hero`)

CRUD for `HeroSlide`: kicker tag, headline, subtitle, button text, button link (internal path or URL), image, active flag, order. Only active slides render, sorted by `sortOrder`. If none exist, defaults from `lib/heroSlides.ts` are used.

### 7.10 Landing Pages (`/admin/landing`)

Dedicated campaign page per product at `/landing/<product-slug>`.
In admin: pick a product, set a **video** (upload ≤15 MB to the `landing-videos` folder, or paste a YouTube URL) and a **landing discount percentage**. These are stored on the Product (`videoUrl`, `landingDiscountPercentage`). The landing page reads selling price/regular price from the catalog and shows the discount. With no video it shows the main product photo.
Share the URL in ads (Facebook/TikTok). Orders from it go through the normal order pipeline.

### 7.11 Finances (`/admin/finances`)

- Manual ledger of `FinanceTransaction` (INCOME or EXPENSE) with categories (Marketing, Office Rent, Logistics, Packaging, Supplier, Salary, Utilities, Custom).
- Timeframes: today, yesterday, week, month, last month, year, custom range, all.
- `GET /api/admin/finances` also computes per-order **profit**: order total − cost of goods (buying price × qty, variation → snapshot → catalog fallback) − Pathao fee; and **delivered revenue** totals.
- Record ad spend, rent, salaries here so Dashboard → Profit & Costs shows true net profit.

### 7.12 Reports (`/admin/analytics`, `AnalyticsTab`)

Detailed sales reports over the order set (periods, revenue by day, top products, status mix) using the same helpers as the dashboard.

### 7.13 Security (`/admin/security`)

- List/add/remove blocked IPs (`BlockedIp`) with reason and who blocked.
- Blocked IPs are enforced server-side on checkout (403), login and signup. They also mark customers as "Blocked" in the CRM. The per-customer block additionally disables that account's login.

### 7.14 Store Settings (`/admin/settings`, `SettingsTab`)

Everything is stored as JSON rows in `SiteSetting`; each save busts the settings cache and broadcasts `settings_sync`.

| Key | Controls |
|---|---|
| `store` | `freeShippingThreshold` (order subtotal that unlocks free delivery; 0 = off), `currencySymbol` (stored only; UI always shows ৳) |
| `site` | Contact phone, email, address, WhatsApp, Instagram, Facebook, YouTube (footer, WhatsApp widget, JSON-LD). Empty = hidden |
| `value-props` | The "Why choose us" cards (icon from a fixed list + title + text) |
| `announcement` | Top bar text, link, link label, active flag, plus the **quantity free-delivery offer** (`freeDeliveryOffer`, `freeDeliveryMinQty` default 8, `freeDeliveryCategory` default `Hijab`, or `all`) |
| `payment` | bKash number, account type, step-by-step instructions shown in the checkout bKash sheet |

### 7.15 Delivery Zones (`/admin/delivery`)

CRUD for `DeliveryZone` (name, charge, ETA text, active, order, sub-areas with optional charge). The checkout reads active zones for the area dropdowns. **The fee actually charged is calculated by the tier rules in section 9, not by the zone's `charge` field** — treat zones as a selector/ETA list unless you change `calculateShippingFee`.

### 7.16 POS / "New Order" (button in sidebar and header, `components/admin/pos/*`)

Point-of-sale for phone/Facebook/in-store orders.

- **Catalog pane**: search products, tap to add; **VariantSheet** to choose colour/size (shows stock per size).
- **Ticket pane**: quantity (max 99 per line), discount (amount or percent), delivery presets (Inside Dhaka 80, Dhaka sub-area 100, Outside Dhaka 150, Free 0), customer lookup (`/api/customers?query=`) or quick add, payment: Cash, bKash, Card/Bank (marked paid) or Cash on Delivery (delivery sales only).
- **Sale mode**: *Walk-in* (anonymous; phone stored as `WALKIN`, no customer profile) or *Delivery* (needs name, phone, address).
- **Held drawer**: park a ticket and resume later.
- Submits to `POST /api/orders` exactly like the storefront, so stock, numbering, promo logic, sockets and reports behave identically. Real-time order sound/badge also fires.

---

## 8. Order lifecycle (the core flow)

### 8.1 Creation — `POST /api/orders`

1. `buildOrderData` sanitises the body (unknown keys dropped, items normalised, shipping address needs at least name + phone). Order number is the client's `FLK-xxxxx` or a generated one.
2. **Idempotency**: if the same order number with the same phone already exists, the existing order is returned (no duplicate, no double stock deduction). A clash with a different phone gets a fresh number.
3. **Prices are recomputed on the server** from the catalog (line prices, subtotal, combo discount; client values ignored), and the **shipping fee is recomputed** too: reads `store` + `announcement` settings, decides free-delivery eligibility (section 9), otherwise parses the address into Dhaka / sub-area / outside tier. Client fee is ignored.
4. If a Pathao city and zone are present, asks Pathao for the merchant delivery price and saves it as `courierDeliveryFee` (internal cost only; never shown as the customer fee). Failure is ignored.
5. **Promo code** is re-validated server-side (section 7.7). Without a code, the discount is the catalog combo discount; a manual `discount` is honoured only for a signed-in admin (POS).
6. Creates the order (with `usedCount` increment in a transaction when a code applies).
7. **Stock decrease** per item (colour+size match in the variation matrix, then totals recomputed).
8. **Customer upsert** into `User` by email (synthetic `<name>@falakcloset.com` or `<phone>@falakcloset.com` when no email).
9. Broadcasts `new_order_alert` to admin via socket.

### 8.2 Typical happy path

```
Customer checkout / POS
        │  POST /api/orders           status=Pending (or as sent)
        ▼
 Pending ──(admin confirms; for bKash: Verify payment first)──► Confirmed
        ▼
 Processing → Packed → Ready for Shipment
        ▼
 "Send to Pathao" ──► Shipped  (consignmentId stored)
        ▼  Pathao webhook / sync / cron
 Out for Delivery → Delivered   (paymentStatus becomes Paid for COD)
        ▼
 Completed (owner's final state; courier can no longer change it)
```

Side paths: `Cancelled`, `Payment Failed`, `Return Requested → Returned → Refund Processing → Refunded`, `Failed Delivery`, `On Hold`.

### 8.3 Stock rules

| Event | Stock |
|---|---|
| Order created | −qty per item |
| Status moves **into** Cancelled / Returned / Refunded / Payment Failed / Failed Delivery | +qty (restock) |
| Status moves **out of** those back to active | −qty again |
| Order deleted in an early stage | +qty (restocked) |
| Order deleted when Shipped / Out for Delivery / Delivered / Completed | unchanged (goods left the shop) |

Matching is by lower-cased colour and size on the product's variation matrix; with no matrix, the product-level `stock` is used. Items without a product id are skipped silently.

### 8.4 Tracking

Customers use `/track` with the order number or tracking number. This is the only public order lookup; list/search by phone is admin-only.

---

## 9. Shipping fee rules

Single source: `lib/shipping/locationBilingual.ts`, called from checkout, cart, POS presets and — authoritatively — `POST /api/orders`.

Free delivery if **any** is true:
1. `store.freeShippingThreshold > 0` and subtotal ≥ threshold.
2. A product has `freeDeliveryQuantity` and the cart holds at least that quantity of that product.
3. The announcement offer is on and the cart has at least `freeDeliveryMinQty` items of `freeDeliveryCategory` (matched on category, sub-category or product name; `all` counts everything).

Otherwise the address text (address, district, city, zone, area; English or Bangla; typo-tolerant via `addressParser.ts`) is mapped to:

| Tier | Fee |
|---|---|
| Dhaka core | ৳80 |
| Dhaka sub-area (Savar, Ashulia, Keraniganj, Gazipur, Tongi, Narayanganj, Dhamrai) | ৳100 |
| Outside Dhaka | ৳150 |

To change the numbers, edit the parser's rates in `src/lib/shipping/addressParser.ts` (and the POS presets in `posModel.ts`). They are code, not admin settings.

---

## 10. Pathao courier integration

Files: `lib/shipping/pathao.ts` (API client), `lib/shipping/courierStatus.ts` (status mapping), `lib/courierSync.ts` (apply updates), routes under `api/shipping/pathao/*`, `api/admin/orders/*`, `api/webhooks/pathao`, `api/cron/pathao-sync`.

| Capability | How |
|---|---|
| Auth | OAuth password grant against `PATHAO_BASE_URL`; token cached and refreshed (`getPathaoAccessToken`) |
| Location pickers | `GET /api/shipping/pathao/cities`, `zones?city_id`, `areas?zone_id` — the browser never calls Pathao directly |
| Price quote | `POST /api/shipping/pathao/price-quote` and order-time quote |
| Create shipment | Admin → order → Send to Pathao → `POST /api/admin/orders/dispatch-pathao`. Refuses if the order already has a `consignmentId` (duplicate protection). `merchant_order_id` = order number |
| Weight | Sum of product `weight` × qty, clamped to 0.5–10 kg |
| COD amount | `order.total`, or **0 if** payment method contains "bkash" **and** `paymentStatus = Verified`; admin can override in the form |
| Status in (push) | Pathao calls `POST /api/webhooks/pathao` |
| Status in (pull) | Admin **Refresh from Pathao** → `POST /api/admin/orders/sync-pathao`; scheduler → `GET /api/cron/pathao-sync` with `Authorization: Bearer <CRON_SECRET>` (disabled until `CRON_SECRET` is set) |
| Unconfigured | `isPathaoConfigured()` false → sync is skipped; location endpoints return built-in mock cities/zones for testing |

Status mapping (`mapCourierStatus`): pickup/created/assigned → `Ready for Shipment`; picked/in-transit/sorting → `Shipped`; out/assigned-for-delivery → `Out for Delivery`; delivered/payment-collected/partial → `Delivered` (+ `paymentStatus = Paid`); delivery-failed → `Failed Delivery`; return → `Returned`; cancel → `Cancelled`; hold and pickup-failed are informational only.

Protection rules (`shouldApplyStatus`): courier events only move an order **forward** (late "picked" after "delivered" is ignored); they never override owner-set `Completed, Cancelled, Refunded, Refund Processing, Return Requested, Payment Failed`; restock/de-stock side effects are applied exactly like a manual status change.

Webhook setup in the Pathao merchant panel: URL `https://<your-domain>/api/webhooks/pathao`, secret = `PATHAO_WEBHOOK_SECRET`. The endpoint answers HTTP 202 with header `X-Pathao-Merchant-Webhook-Integration-Secret`.

Steadfast: env vars exist but there is no Steadfast code in `src` yet.

---

## 11. Real-time layer (Socket.IO)

```
 Browser (admin/storefront)  ──emit──►  socket-server.js (:3001)  ──broadcast──►  all clients + room "admin_room"
 Next.js API routes          ──POST /broadcast {event,data}──►  socket-server.js
```

| Event | Sent when | Admin reaction |
|---|---|---|
| `new_order_alert` | order created | sound, toast, order list/badge update, dashboard "live" bump |
| `order_updated` | status/payment/courier change | row refresh |
| `order_deleted` | order deleted | row removal |
| `product_sync` | product create/update/delete | product list refresh (other tabs) |
| `promotion_sync`, `category_sync`, `settings_sync` | those edits | refresh of that data |

Admin tabs call `join_admin` on connect. Server-side routes push via `lib/socketServerBroadcast.ts`. Env: `NEXT_PUBLIC_SOCKET_URL` (browser → socket server) and, for server pushes, the same URL. If unset, `isSocketEnabled` is false and the app runs without live sync. Deploy the socket server on a host that supports long-lived processes (it honours `PORT`); Vercel serverless cannot host it.

---

## 12. Caching and revalidation

- Storefront reads use `unstable_cache` with tags (`PRODUCTS_TAG`, `CATEGORIES_TAG`, `SITE_SETTINGS_TAG`, hero/banner/zone tags). Settings revalidate hourly unless busted.
- Every admin write calls `revalidateTag(tag, 'max')` and `revalidatePath` for `/`, `/shop`, `/product/<slug>`, `/landing/<slug>`.
- Manual refresh: `POST /api/revalidate?tag=<tag>` (admin only).
- If the storefront shows stale data after an edit made outside the admin (directly in MongoDB), call the revalidate endpoint or restart.

---

## 13. Images and media

- Admin upload → `POST /api/upload` (admin only): `sharp` resizes (longest edge 2000 px), converts images to WebP (quality 82), stores bytes in `UploadedFile`. Max 15 MB image / 15 MB video. Folder names must match `[a-z0-9/_-]{1,60}`.
- Served from `GET /api/images/[id]`; the saved URL is absolute (`NEXT_PUBLIC_SITE_URL` + `/api/images/<id>`), which is why that env var must be correct in every environment.
- `next.config.ts` allow-lists your own host, `images.unsplash.com` and `res.cloudinary.com`. The README still describes Cloudinary as primary; in practice uploads go to MongoDB, and `lib/cloudinary.ts` mostly handles client-side compression and legacy Cloudinary URLs.
- DB-stored media increases database size; large video libraries belong on external storage.

---

## 14. How modules connect (dependency map)

```
                      ┌────────────────────────────┐
 Categories ─────────►│ Product (category as text) │◄──── Landing Pages (videoUrl, landing %)
 Settings/announcement│  stock + variation matrix  │◄──── Reviews (embedded, rating recalculated)
        │             └─────┬───────────────▲──────┘
        │ free-delivery     │ snapshot      │ stock +/−
        ▼ rules             ▼               │
 Cart/Checkout ─────────► ORDER ────────────┘
   ▲   │  promo code          │ ├─► User (auto upsert)  ─► Customers (CRM, VIP, block)
   │   └─► Discount Codes ◄───┘ │      
 Promo Banners (display only)   ├─► Pathao (dispatch, webhook, sync) ─► status back to ORDER
 Homepage Slider (display)      ├─► Socket server ─► Admin live alerts
                                ├─► Finances/Profit (revenue − cost − courier fee − expenses)
                                └─► Dashboard & Reports (metrics from orders + products)
 Security (IP list) ─ informational only
```

Concrete couplings to keep in mind when changing things:

| If you change… | …it affects |
|---|---|
| A product's price | Future orders only (old orders keep their snapshot); landing page and banners |
| Product `buyingPrice` | Profit in Finances, Dashboard, Reports |
| Category name | Product filters (text match) — update products too |
| A promo code's limits | Cart validation and order creation (same function) |
| `freeShippingThreshold` / announcement offer | Cart display and the server-side shipping fee |
| Order status | Stock, revenue counting, customer status in CRM, dashboard stages, Pathao protection rules |
| Pathao credentials | Dispatch, quote, location pickers, auto status updates |
| `NEXT_PUBLIC_SITE_URL` | All newly saved image URLs |

---

## 15. Known issues and security gaps

### Fixed (December 2026 security pass)

| # | Problem | Fix |
|---|---|---|
| 1 | Password reset worked with no OTP when none was pending (account takeover) | `reset-password` now requires a pending OTP that matches exactly; a wrong guess burns the OTP |
| 2 | `/api/reviews`, `/api/promotion-banners` mutations and `DELETE /api/images/[id]` had no admin check | Added to `src/proxy.ts` admin-only list **and** checked inside each handler |
| 3 | Public reads of coupon codes, pending reviews, blocked-IP list | `GET /api/promotions`, `/api/reviews`, `/api/security/*` are admin-only for every method |
| 4 | Order price, subtotal and combo discount trusted the browser | `POST /api/orders` re-prices every line from the catalog (`repriceItemsFromCatalog` in `lib/orders.ts`), recomputes the combo discount and replaces the stored product snapshot. Only a signed-in admin (POS) may set a manual discount |
| 5 | IP block list never enforced; `userIp` came from the request body | IP is read from `x-forwarded-for` / `x-real-ip` (`lib/clientIp.ts`); blocked IPs get 403 on checkout, login and signup (admins exempt on orders). The fake client-side check in checkout was removed |
| 6 | Pathao webhook had a hard-coded fallback secret | Fallback removed; set `PATHAO_WEBHOOK_SECRET` |
| 7 | Guest review submission was silently blocked by the `/api/products` mutation rule | `POST /api/products/<id>/reviews` is exempted in the proxy |

### Still open

1. **Password-reset OTP is never delivered.** There is no SMS/email sender, so customers cannot complete a reset. Needs an SMS gateway (or an admin-assisted reset).
2. **Admin login** uses a plain `===` compare, has no rate limit or lockout, and the session lasts 365 days. `AUTH_SECRET` falls back to a known dev string if unset.
3. **IP blocking depends on proxy headers.** Behind a host that does not set `x-forwarded-for` correctly, it is spoofable or empty (empty IPs are never blocked).
4. **Customer profile emails are synthetic** (`name@falakcloset.com`), so two customers with the same name and no email collide into one profile.
5. **Review throttle is in-memory** (per instance; resets on restart).
6. **Category rename does not cascade** to products (text match).
7. **Delivery Zone `charge` is not used** in the fee calculation (tier rules in code are).
8. **Stock is not checked at order time** (quantity can exceed stock; stock floors at 0).
9. **README drift:** it calls Cloudinary the image store; uploads actually go to MongoDB.
10. One `DATABASE_URL`, no dev/prod separation.

---

## 16. Daily operating playbooks

### 16.1 Morning routine
1. Open `/admin` → Dashboard → Summary: read the insights (orders waiting, low stock).
2. `/admin/orders` → pill **Unverified Payments**: verify bKash TrxIDs in your bKash app, then **Verify payment** or **Reject**.
3. Pill **Pending**: call/WhatsApp if needed, then **Confirm**.
4. Move confirmed orders through Processing → Packed → Ready for Shipment as you physically prepare them.

### 16.2 Ship an order
1. Order → **Send to Pathao**. Check city/zone/area, weight, and COD amount (0 if bKash verified).
2. Submit; the order becomes `Shipped` and shows the consignment id and courier chip.
3. Print the receipt/label and hand over the parcel.
4. Statuses update by themselves (webhook, cron, or **Refresh from Pathao**).

### 16.3 Add a new product
1. Products → **Add Product** → complete the 5 steps. Fill buying price and weight.
2. In step 4, add every colour and size with stock; hide sizes you do not sell.
3. Save; confirm it on the storefront (`/shop`, `/product/<slug>`).
4. Optional: Landing Pages → add video + offer, share `/landing/<slug>`.

### 16.4 Run a promotion
1. Discount Codes → create the code (limits, expiry, min spend).
2. Promo Banners → create a matching banner with the same code (and a flash-sale end time if needed).
3. Homepage Slider → add a hero slide linking to `/shop` or `/live-promotions`.
4. Settings → Announcement for the top bar and optional "buy N get free delivery" rule.

### 16.5 Phone/Facebook/in-store order
Sidebar **New Order** → pick products and variants → choose Walk-in or Delivery → payment → Place order. For delivery orders, dispatch to Pathao afterwards like any other order.

### 16.6 Handle cancel/return
Set status to `Cancelled` (before shipping) or `Returned` (after courier return). Stock is restored automatically. For refunds use `Refund Processing` → `Refunded` and record the money movement in Finances.

### 16.7 Month end
Finances → record all expenses → timeframe `last_month` → export; Reports for sales; Dashboard → Profit & Costs for net profit.

---

## 17. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Admin login says "not configured" (503) | `ADMIN_USERNAME` / `ADMIN_PASSWORD` missing in `.env`; restart `npm run dev` |
| Redirected to `/admin?reason=session-required` | Cookie missing/expired or `AUTH_SECRET` changed (invalidates all sessions) |
| `PrismaClientInitializationError` / pages 500 | Bad `DATABASE_URL`, IP not allow-listed in Atlas, or `prisma generate` not run (`npx prisma generate`) |
| No live order alerts | Socket server not running, or `NEXT_PUBLIC_SOCKET_URL` unset/wrong; check `http://localhost:3001/health` |
| Images show broken | `NEXT_PUBLIC_SITE_URL` differs from the host the images were saved under; check `next.config.ts` hosts |
| Edit saved but storefront old | Cache; the admin write normally busts it — otherwise `POST /api/revalidate?tag=products` (admin) |
| "Order already dispatched to Pathao" | Order already has `consignmentId`; cannot dispatch twice |
| Pathao cities look fake (Dhaka, Chattogram …) | Pathao env vars missing → built-in mock data in use |
| Courier status never updates | Webhook not configured and `CRON_SECRET` not set; use **Refresh from Pathao** or add a scheduler |
| Stock negative/wrong | Items lacking product id are skipped; variation colour/size spelling must match order item exactly (case-insensitive) |
| Profit looks too high | Missing `buyingPrice` on products/variations |
| Duplicate colour/size rows | Run `/api/admin/maintenance/dedupe-variations` |
| Port 3000/3001 busy | `lsof -nP -iTCP:3000 -sTCP:LISTEN` then stop the process |

---

## 18. API reference

Auth column: **Public**, **User** (customer session), **Admin** (admin cookie via proxy and/or handler), (no ⚠ entries remain).

### Auth and users
| Method + path | Auth | Purpose |
|---|---|---|
| `POST /api/auth/signup` | Public | Create customer account |
| `POST /api/auth/login` | Public | Email/phone + password → session cookie |
| `POST /api/auth/logout` | Public | Clear cookie |
| `GET /api/auth/me` | Public (returns null if none) | Current customer |
| `POST /api/auth/check-user` | Public | Check whether an account exists |
| `GET/PATCH /api/user/me` | User | Profile |
| `GET/PUT /api/user/me/cart` | User | Server-side cart |
| `GET/POST/PUT /api/user/me/wishlist` | User | Server-side wishlist |
| `POST /api/user/reset-password` | Public | `request-otp` / `reset-password` (needs a pending OTP; no sender yet — section 15) |
| `GET /api/user/all` | Admin | All users |
| `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/session` | Public | Admin session |

### Catalog
| Method + path | Auth | Purpose |
|---|---|---|
| `GET /api/products` | Public (buying price hidden) | List; add `page&pageSize&category&subCategory&stock&query&sort&dir` for the admin paginated view |
| `POST /api/products` | Admin | Create |
| `GET/PUT/PATCH/DELETE /api/products/[id]` | GET public; others Admin | One product by id or slug |
| `POST /api/products/[id]/reviews` | Public | Submit review (pending) |
| `POST /api/products/seed`, `POST /api/seed`, `POST /api/categories/seed` | Admin | Seed demo data |
| `GET/POST/PUT/DELETE /api/categories` | GET public; others Admin | Categories |
| `GET/PATCH/DELETE /api/reviews` | Admin | Review moderation |

### Orders and customers
| Method + path | Auth | Purpose |
|---|---|---|
| `POST /api/orders` | Public | Create order (guest checkout / POS) |
| `GET /api/orders?query=` | Public | Exact order/tracking number lookup |
| `GET /api/orders` (and paginated) | Admin | List with counts and stats |
| `PATCH /api/orders` | Admin | `{ orderId, status?, paymentStatus? }` |
| `DELETE /api/orders` | Admin | `{ ids: [...] }` up to 100 |
| `GET /api/orders/mine` | User | Own orders |
| `GET/POST /api/customers` | Admin | CRM directory / add customer |
| `GET /api/admin/products/[id]/cart` | Admin | Who has this product in cart |

### Marketing and content
| Method + path | Auth | Purpose |
|---|---|---|
| `GET /api/promotions` | Admin | List all codes |
| `POST/PATCH/DELETE /api/promotions` | Admin | Manage codes |
| `POST /api/promotions/validate` | Public | `{ code, cartSubtotal }` → discount |
| `GET /api/promotion-banners` | Public | Banners |
| `POST/PATCH/DELETE /api/promotion-banners` | Admin | Manage banners |
| `GET /api/hero-slides` | Public | Slides |
| `POST/PATCH/DELETE /api/hero-slides` | Admin | Manage slides |
| `GET /api/delivery-zones` | Public | Zones |
| `POST/PUT/DELETE /api/delivery-zones` | Admin | Manage zones |
| `GET /api/settings?key=` | Public | Read a setting |
| `POST /api/settings` | Admin | Write a setting |

### Shipping and courier
| Method + path | Auth | Purpose |
|---|---|---|
| `GET /api/shipping/pathao/cities`, `zones`, `areas` | Public | Location pickers |
| `POST /api/shipping/pathao/price-quote` | Public | Delivery price quote |
| `POST /api/admin/orders/dispatch-pathao` | Admin | Create Pathao shipment |
| `POST /api/admin/orders/sync-pathao` | Admin | Pull live statuses |
| `GET /api/cron/pathao-sync` | Bearer `CRON_SECRET` | Scheduled pull |
| `GET/POST /api/webhooks/pathao` | Pathao | Push status updates |

### Business, media, security, ops
| Method + path | Auth | Purpose |
|---|---|---|
| `GET/POST/DELETE /api/admin/finances` | Admin | Ledger + profit summary |
| `POST/DELETE /api/upload` | Admin | Upload / delete media |
| `GET/HEAD /api/images/[id]` | Public | Serve stored media |
| `DELETE /api/images/[id]` | Admin | Delete stored media |
| `GET/POST/DELETE /api/security/block-ip` | Admin | Blocked IPs |
| `POST /api/revalidate?tag=` | Admin | Manual cache bust |
| `GET/POST /api/admin/maintenance/dedupe-variations` | Admin | Fix duplicate variations |

---

## 19. Environment variables

| Variable | Required | Meaning |
|---|---|---|
| `DATABASE_URL` | Yes | MongoDB connection string |
| `AUTH_SECRET` | Yes (prod) | Signs session cookies; use 32+ random chars |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Yes | Admin login |
| `NEXT_PUBLIC_SITE_URL` | Yes (prod) | Public base URL; used in image URLs and image allow-list |
| `NEXT_PUBLIC_SOCKET_URL` | For live updates | Socket server URL (default idea: `http://localhost:3001`) |
| `SOCKET_PORT` / `PORT` | Optional | Socket server port (default 3001) |
| `PATHAO_BASE_URL` | For courier | Production `https://api-hermes.pathao.com`; sandbox per Pathao docs |
| `PATHAO_CLIENT_ID`, `PATHAO_CLIENT_SECRET`, `PATHAO_USERNAME`, `PATHAO_PASSWORD` | For courier | OAuth credentials |
| `PATHAO_STORE_ID` | For courier | Default pickup store id |
| `PATHAO_WEBHOOK_SECRET` | For courier | Webhook integration secret (required; there is no fallback) |
| `PATHAO_WEBHOOK_REQUIRE_SIGNATURE` | Optional | `true` rejects unsigned webhooks |
| `CRON_SECRET` | Optional | Enables `/api/cron/pathao-sync` |
| `STEADFAST_USER`, `STEADFAST_PASSWORD` | Unused | Reserved, no code yet |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_URL` | Legacy | Only for old Cloudinary-hosted images |

Never commit `.env` (it is git-ignored). Keep real credentials out of chat, tickets and screenshots.
