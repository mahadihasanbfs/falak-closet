import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/session';
import { buildOrderData, generateOrderNumber, serializeOrder, OrderValidationError, adjustStockForOrderItems, repriceItemsFromCatalog } from '@/lib/orders';
import { getClientIp, isIpBlocked } from '@/lib/clientIp';
import { evaluatePromotion } from '@/lib/promotions';
import { getPathaoDeliveryFee, calculateOrderWeight } from '@/lib/shipping/pathao';
import { getStoreSettingsSafe, getAnnouncementSafe } from '@/lib/siteSettings';
import { checkIsFreeDelivery, calculateShippingFee } from '@/lib/shipping/locationBilingual';
import { broadcastSocketEventServer } from '@/lib/socketServerBroadcast';

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : 'Server error';
}

// ─── GET /api/orders ─────────────────────────────────────────────────────────
// Without query params: legacy full response `{ orders }` (used by CartContext
// and the admin dashboard context).
//
// With `page`/`pageSize`: server-paginated admin view —
//   GET /api/orders?page=2&pageSize=8&status=Processing&query=017&sort=date&dir=desc
//   → { orders: [...one page...], pagination, counts, stats }
//   status: All | Unverified Payments | Pending | Processing | Quality Checked |
//           Shipped | Out for Delivery | Delivered | Cancelled
//   sort:   date | total   dir: asc | desc
//   pageSize caps at 100 for views and 500 for CSV export.
const STATUS_FILTERS = [
  'All',
  'Unverified Payments',
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Ready for Shipment',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Completed',
  'Payment Pending',
  'Payment Failed',
  'Cancelled',
  'Return Requested',
  'Returned',
  'Refund Processing',
  'Refunded',
  'Failed Delivery',
] as const;
const ORDER_SORTS = ['date', 'total'] as const;

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;

    // Public order tracking: ONE exact order-id / tracking-number lookup, nothing else.
    // Listing, searching by phone/name and pagination expose customer data → admin only.
    const isLookup = !sp.has('page') && !sp.has('pageSize') && sp.has('query');
    if (isLookup) {
      const raw = (sp.get('query') || '').trim().replace(/^#/, '');
      if (!raw) return NextResponse.json({ success: true, orders: [] });
      const upper = raw.toUpperCase();
      const rows = await prisma.order.findMany({
        where: {
          OR: [
            { orderNumber: { in: [raw, upper, `FLK-${upper}`] } },
            { trackingNumber: { in: [raw, upper] } },
          ],
        },
        take: 5,
      });
      return NextResponse.json({ success: true, orders: rows.map(serializeOrder) });
    }

    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 401 });
    }

    const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
    const serialized = orders.map(serializeOrder);

    if (!sp.has('page') && !sp.has('pageSize')) {
      return NextResponse.json({ success: true, orders: serialized });
    }

    const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
    const pageSize = Math.min(500, Math.max(1, parseInt(sp.get('pageSize') || '8', 10) || 8));
    const rawStatus = sp.get('status') || 'All';
    const status = (STATUS_FILTERS as readonly string[]).includes(rawStatus) ? rawStatus : 'All';
    const query = (sp.get('query') || '').trim().toLowerCase();
    const rawSort = sp.get('sort') || 'date';
    const sort = (ORDER_SORTS as readonly string[]).includes(rawSort) ? rawSort : 'date';
    const dir = sp.get('dir') === 'asc' ? 'asc' : 'desc';

    const isUnverified = (o: (typeof serialized)[number]) =>
      o.paymentMethod === 'bKash Send Money (Manual)' && o.paymentStatus === 'Pending';

    // Pill counts are computed over the ENTIRE order book (search-independent),
    // matching the previous client-side pill behaviour.
    const counts: Record<string, number> = { All: serialized.length, 'Unverified Payments': 0 };
    for (const st of STATUS_FILTERS) {
      if (st !== 'All' && st !== 'Unverified Payments') counts[st] = 0;
    }
    let revenue = 0;
    let delivered = 0;
    let pendingFulfillment = 0;
    for (const o of serialized) {
      if (counts[o.status] !== undefined) counts[o.status] += 1;
      if (isUnverified(o)) counts['Unverified Payments'] += 1;
      revenue += o.total;
      if (o.status === 'Delivered' || o.status === 'Completed') delivered += 1;
      if (
        o.status === 'Pending' ||
        o.status === 'Confirmed' ||
        o.status === 'Processing' ||
        o.status === 'Packed' ||
        o.status === 'Ready for Shipment' ||
        o.status === 'Payment Pending' ||
        o.status === 'On Hold' ||
        o.status === 'Quality Checked'
      ) {
        pendingFulfillment += 1;
      }
    }

    // Search → status filter → sort → paginate
    const searched = query
      ? serialized.filter((o) => {
          const hay = [
            o.id,
            o.shippingAddress?.phone || '',
            o.shippingAddress?.fullName || '',
            o.shippingAddress?.district || o.shippingAddress?.city || '',
          ];
          return hay.some((h) => h.toLowerCase().includes(query));
        })
      : serialized;

    const filtered =
      status === 'All'
        ? searched
        : status === 'Unverified Payments'
          ? searched.filter(isUnverified)
          : searched.filter((o) => o.status === status);

    const dirMul = dir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      if (sort === 'total') return (a.total - b.total) * dirMul;
      return (
        (new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()) * dirMul
      );
    });

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.min(page, totalPages);
    const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

    return NextResponse.json({
      success: true,
      orders: pageRows,
      pagination: { page: safePage, pageSize, totalItems, totalPages },
      counts,
      stats: {
        totalOrders: serialized.length,
        pendingFulfillment,
        delivered,
        revenue,
      },
    });
  } catch (err) {
    console.error('[GET /api/orders]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch orders' },
      { status: 500 }
    );
  }
}

// ─── POST /api/orders ────────────────────────────────────────────────────────
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const isAdmin = await isAdminAuthenticated();

    // Server-observed IP only — the body value is attacker-controlled.
    const clientIp = getClientIp(req);
    if (!isAdmin && (await isIpBlocked(clientIp))) {
      return NextResponse.json(
        { success: false, error: 'Your IP address has been restricted. Please contact Falak Closet support.' },
        { status: 403 }
      );
    }

    const data = buildOrderData(body);
    data.userIp = clientIp || undefined;
    let warning: string | undefined = undefined;

    // Idempotency: a retry/double-submit reuses the same order number. Return the
    // existing order instead of creating a duplicate (and deducting stock twice).
    // A genuine collision (different customer) gets a fresh number.
    const clash = await prisma.order.findFirst({ where: { orderNumber: data.orderNumber } });
    if (clash) {
      if (clash.shippingAddress?.phone === data.shippingAddress?.phone) {
        return NextResponse.json(
          { success: true, message: 'Order already placed', order: serializeOrder(clash) },
          { status: 200 }
        );
      }
      for (let i = 0; i < 5; i++) {
        const candidate = generateOrderNumber();
        if (!(await prisma.order.findFirst({ where: { orderNumber: candidate }, select: { id: true } }))) {
          data.orderNumber = candidate;
          break;
        }
      }
    }

    // Prices, subtotal and combo discount come from the catalog, never the browser.
    const repriced = await repriceItemsFromCatalog(data.items as Parameters<typeof repriceItemsFromCatalog>[0]);
    data.items = repriced.items;
    data.subtotal = repriced.subtotal;
    const subtotal = repriced.subtotal;
    const comboDiscount = Math.min(subtotal, repriced.comboDiscount);

    const storeSettings = await getStoreSettingsSafe();
    const announcement = await getAnnouncementSafe();
    const isFreeShipping = checkIsFreeDelivery(
      data.items as any,
      subtotal,
      storeSettings.freeShippingThreshold,
      announcement
    );

    // Calculate customer delivery fee based on standard store rates:
    // Inside Dhaka: 80, Sub-area Dhaka: 100, Outside Dhaka: 150 (or 0 if free delivery)
    const shippingCalc = calculateShippingFee({
      district: body.shippingAddress?.district,
      city: body.shippingAddress?.city,
      address: body.shippingAddress?.fullAddress || body.shippingAddress?.street,
      zoneName: body.shippingAddress?.pathaoZoneName || body.deliveryZone,
      areaName: body.shippingAddress?.pathaoAreaName || body.deliverySubArea,
      subtotal,
      freeShippingThreshold: storeSettings.freeShippingThreshold,
      isFreeDelivery: isFreeShipping,
      items: data.items as any,
      announcement,
    });

    data.shippingFee = isFreeShipping ? 0 : shippingCalc.fee;

    // Server-side Pathao delivery fee quote for internal merchant logistics only
    // (Does not overwrite the standard customer shipping fee)
    const pathaoCityId = body.shippingAddress?.pathaoCityId;
    const pathaoZoneId = body.shippingAddress?.pathaoZoneId;

    if (pathaoCityId && pathaoZoneId) {
      try {
        const weight = calculateOrderWeight(data.items as any);
        const quote = await getPathaoDeliveryFee({
          cityId: parseInt(String(pathaoCityId), 10),
          zoneId: parseInt(String(pathaoZoneId), 10),
          weight,
        });

        data.courierDeliveryFee = quote.final_price;
      } catch (pathaoErr) {
        console.error('[POST /api/orders] Pathao price calculation failed:', pathaoErr);
      }
    }

    const shippingFee = typeof data.shippingFee === 'number' ? data.shippingFee : 0;

    if (body.promoCode) {
      const cleanCode = String(body.promoCode).toUpperCase().trim();
      const promotion = await prisma.promotion.findUnique({ where: { code: cleanCode } });

      if (!promotion) {
        warning = `Promo code "${cleanCode}" could not be applied: Code is invalid.`;
        data.discount = comboDiscount;
        data.promoCode = null;
      } else {
        const evaluation = evaluatePromotion(promotion, subtotal);
        if (!evaluation.isValid) {
          warning = `Promo code "${cleanCode}" could not be applied: ${evaluation.error}`;
          data.discount = comboDiscount;
          data.promoCode = null;
        } else {
          data.discount = Math.min(subtotal, (evaluation.calculatedDiscount || 0) + comboDiscount);
          data.promoCode = promotion.code;
        }
      }
    } else {
      // Only a signed-in admin (POS) may set a manual discount.
      const manual = Number(body.discount);
      data.discount =
        isAdmin && Number.isFinite(manual) && manual >= 0 ? Math.min(subtotal, manual) : comboDiscount;
      data.promoCode = null;
    }
    data.total = Math.max(0, subtotal - (data.discount || 0) + shippingFee);

    let order;
    if (data.promoCode && !warning) {
      // Best-effort atomic transaction to create order and increment coupon usage.
      // MongoDB does not support native row-level locks, so this serves as a
      // best-effort race guard to ensure usedCount is kept in sync with the order record.
      const [newOrder] = await prisma.$transaction([
        prisma.order.create({ data }),
        prisma.promotion.update({
          where: { code: data.promoCode },
          data: { usedCount: { increment: 1 } },
        }),
      ]);
      order = newOrder;
    } else {
      order = await prisma.order.create({ data });
    }

    // Deduct stock for ordered items from product stock & variation matrix
    try {
      await adjustStockForOrderItems(order.items, 'decrease');
    } catch (stockErr) {
      console.error('[POST /api/orders] stock deduction failed:', stockErr);
    }

    // Auto-register the customer as a user profile. Deliberately in its own
    // try/catch: the order is already committed, so a profile-sync failure must
    // not turn a successful purchase into an error response.
    try {
      const { fullName, phone, district, city, fullAddress, street } = order.shippingAddress;
      // Anonymous in-store sales ("WALKIN") are not customers — never create a profile for them.
      if (phone === 'WALKIN') throw new Error('walk-in sale: no customer profile');
      const email =
        order.userEmail ||
        (fullName ? `${fullName.toLowerCase().replace(/[^a-z0-9]/g, '')}@falakcloset.com` : '') ||
        `${phone}@falakcloset.com`;

      const profile = {
        phone,
        name: fullName,
        district: district || city || 'Dhaka',
        fullAddress: fullAddress || street || 'Dhaka, Bangladesh',
        ...(order.userIp ? { ip: order.userIp } : {}),
      };

      await prisma.user.upsert({
        where: { email: email.toLowerCase() },
        update: profile,
        create: { email: email.toLowerCase(), ...profile },
      });
    } catch (profileErr) {
      console.error('[POST /api/orders] profile sync skipped', profileErr);
    }

    const serialized = serializeOrder(order);
    void broadcastSocketEventServer('new_order_alert', serialized);

    return NextResponse.json(
      {
        success: true,
        message: 'Order placed',
        order: serialized,
        ...(warning ? { warning } : {}),
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof OrderValidationError) {
      return NextResponse.json({ success: false, error: err.message }, { status: 400 });
    }
    console.error('[POST /api/orders]', err);
    return NextResponse.json({ success: false, error: errorMessage(err) }, { status: 500 });
  }
}

// ─── PATCH /api/orders ───────────────────────────────────────────────────────
// body: { orderId: 'FLK-12345', status?: 'Out for Delivery', paymentStatus?: 'Verified' | 'Rejected' }
export async function PATCH(req: Request) {
  try {
    const { orderId, status, paymentStatus } = await req.json();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'orderId is required' },
        { status: 400 }
      );
    }

    // `orderId` is the customer-facing FLK number, which lives in `orderNumber`.
    const existing = await prisma.order.findUnique({ where: { orderNumber: String(orderId) } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const updateData: { status?: string; paymentStatus?: string } = {};
    if (status !== undefined) updateData.status = String(status);
    if (paymentStatus !== undefined) updateData.paymentStatus = String(paymentStatus);

    // If order status changes to or from restock statuses ('Cancelled', 'Returned', 'Refunded', 'Payment Failed', 'Failed Delivery'), adjust stock accordingly
    if (status !== undefined && String(status) !== existing.status) {
      const newStatus = String(status);
      const oldStatus = existing.status;
      const isRestock = (st: string) =>
        st === 'Cancelled' ||
        st === 'Returned' ||
        st === 'Refunded' ||
        st === 'Payment Failed' ||
        st === 'Failed Delivery';

      try {
        if (isRestock(newStatus) && !isRestock(oldStatus)) {
          // Restock items back to inventory
          await adjustStockForOrderItems(existing.items, 'increase');
        } else if (!isRestock(newStatus) && isRestock(oldStatus)) {
          // Re-deduct items from inventory
          await adjustStockForOrderItems(existing.items, 'decrease');
        }
      } catch (stockErr) {
        console.error('[PATCH /api/orders] stock adjustment failed:', stockErr);
      }
    }

    const order = await prisma.order.update({
      where: { orderNumber: existing.orderNumber },
      data: updateData,
    });

    const serialized = serializeOrder(order);
    void broadcastSocketEventServer('order_updated', serialized);

    return NextResponse.json({
      success: true,
      message: 'Order updated',
      order: serialized,
    });
  } catch (err) {
    console.error('[PATCH /api/orders]', err);
    return NextResponse.json({ success: false, error: errorMessage(err) }, { status: 500 });
  }
}

// ─── DELETE /api/orders — admin only ─────────────────────────────────────────
// body: { ids: string[] }  (database id or order number, up to 100)
// Stock is restored for orders that have not shipped yet; shipped/delivered orders
// keep their stock deduction (the goods left the shop).
const KEEP_STOCK_ON_DELETE = new Set(['Shipped', 'Out for Delivery', 'Delivered', 'Completed']);
const ALREADY_RESTOCKED = new Set(['Cancelled', 'Returned', 'Refunded', 'Payment Failed', 'Failed Delivery']);

export async function DELETE(req: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const ids: string[] = Array.isArray(body?.ids)
      ? body.ids.map((x: unknown) => String(x).trim()).filter(Boolean)
      : body?.id
      ? [String(body.id).trim()]
      : [];
    if (ids.length === 0) {
      return NextResponse.json({ success: false, error: 'No order selected' }, { status: 400 });
    }
    if (ids.length > 100) {
      return NextResponse.json({ success: false, error: 'Delete at most 100 orders at a time' }, { status: 400 });
    }

    let deleted = 0;
    let restocked = 0;
    const failed: string[] = [];

    for (const id of ids) {
      try {
        const isObjectId = /^[a-f\d]{24}$/i.test(id);
        const order = await prisma.order.findFirst({ where: isObjectId ? { id } : { orderNumber: id } });
        if (!order) {
          failed.push(id);
          continue;
        }
        if (!KEEP_STOCK_ON_DELETE.has(order.status) && !ALREADY_RESTOCKED.has(order.status)) {
          try {
            await adjustStockForOrderItems(order.items, 'increase');
            restocked += 1;
          } catch (stockErr) {
            console.error('[DELETE /api/orders] restock failed:', stockErr);
          }
        }
        await prisma.order.delete({ where: { id: order.id } });
        deleted += 1;
        void broadcastSocketEventServer('order_deleted', { id: order.orderNumber, _id: order.id });
      } catch (err) {
        console.error('[DELETE /api/orders]', id, err);
        failed.push(id);
      }
    }

    if (deleted === 0) {
      return NextResponse.json({ success: false, error: 'Order not found — it may already be deleted', deleted, restocked, failed }, { status: 404 });
    }
    return NextResponse.json({ success: true, deleted, restocked, failed });
  } catch (err) {
    console.error('[DELETE /api/orders]', err);
    return NextResponse.json({ success: false, error: errorMessage(err) }, { status: 500 });
  }
}
