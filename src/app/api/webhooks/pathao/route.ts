import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { applyCourierUpdate } from '@/lib/courierSync';

// No hard-coded fallback: without PATHAO_WEBHOOK_SECRET the handshake header is empty
// and signed requests are rejected (a made-up secret would be public in the repo).
const INTEGRATION_SECRET = process.env.PATHAO_WEBHOOK_SECRET || '';

/** Helper to create responses matching Pathao's exact HTTP 202 & secret header requirements */
function createWebhookResponse(
  data: Record<string, unknown>,
  status: number = 202
) {
  return NextResponse.json(data, {
    status,
    headers: {
      'X-Pathao-Merchant-Webhook-Integration-Secret': INTEGRATION_SECRET,
    },
  });
}

/**
 * GET /api/webhooks/pathao
 * Pathao Webhook Integration Handshake endpoint (GET method).
 */
export async function GET() {
  return createWebhookResponse(
    { success: true, message: 'Pathao Webhook endpoint active' },
    202
  );
}

/**
 * POST /api/webhooks/pathao
 * Pathao Webhook Listener for real-time order status updates & integration handshake.
 */
export async function POST(req: NextRequest) {
  try {
    // Pathao signs webhooks with the integration secret. A wrong signature is rejected;
    // set PATHAO_WEBHOOK_REQUIRE_SIGNATURE=true to also reject unsigned requests.
    const signature = req.headers.get('x-pathao-signature');
    if (signature !== null && (!INTEGRATION_SECRET || signature !== INTEGRATION_SECRET)) {
      return NextResponse.json({ success: false, error: 'Invalid webhook signature' }, { status: 401 });
    }
    if (signature === null && process.env.PATHAO_WEBHOOK_REQUIRE_SIGNATURE === 'true') {
      return NextResponse.json({ success: false, error: 'Missing webhook signature' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);

    // If empty payload or handshake test
    if (!body) {
      return createWebhookResponse(
        { success: true, message: 'Integration test received' },
        202
      );
    }

    // Extract fields from Pathao webhook payload
    const consignmentId = body.consignment_id || body.consignmentId || body.consignment_number;
    const merchantOrderId = body.merchant_order_id || body.merchantOrderId || body.order_id;
    const rawPathaoStatus = String(body.event || body.event_type || body.order_status_slug || body.order_status || body.status || '').trim();

    // Integration handshake event (or missing order IDs during Pathao verification test)
    if (!consignmentId && !merchantOrderId) {
      console.log('[Pathao Webhook] Integration handshake test received:', body);
      return createWebhookResponse(
        {
          success: true,
          message: 'Pathao Webhook integration handshake successful',
        },
        202
      );
    }

    console.log(
      `[Pathao Webhook] Received status update: ${rawPathaoStatus} for consignment ${consignmentId || 'N/A'} / order ${merchantOrderId || 'N/A'}`
    );

    // Locate matching order in DB
    const searchConditions: Array<Record<string, string>> = [];
    if (consignmentId) searchConditions.push({ consignmentId: String(consignmentId) });
    if (merchantOrderId) searchConditions.push({ orderNumber: String(merchantOrderId) });

    const order = await prisma.order.findFirst({
      where: {
        OR: searchConditions,
      },
    });

    if (!order) {
      console.warn(`[Pathao Webhook] Order not found for consignment: ${consignmentId}, order: ${merchantOrderId}`);
      // Return 202 so Pathao integration test passes even if order ID is a dummy test ID from Pathao
      return createWebhookResponse(
        { success: true, message: 'Webhook received, order not found' },
        202
      );
    }

    const change = await applyCourierUpdate(order, rawPathaoStatus, consignmentId ? String(consignmentId) : undefined);

    return createWebhookResponse(
      {
        success: true,
        message: change
          ? `Order #${order.orderNumber}: ${change.from} → ${change.to} (Courier: ${change.courierStatus})`
          : `Order #${order.orderNumber}: no change (Courier: ${rawPathaoStatus})`,
      },
      202
    );
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Pathao webhook execution failed';
    console.error('[POST /api/webhooks/pathao] Exception:', err);
    return createWebhookResponse(
      { success: false, error: errorMsg },
      202
    );
  }
}
