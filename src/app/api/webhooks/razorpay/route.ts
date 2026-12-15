import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Payment from '@/models/Payment';
import {
  activatePaidTenant,
  verifyRazorpayWebhookSignature,
} from '@/lib/razorpay';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const signature = request.headers.get('x-razorpay-signature') || '';
    const rawBody = await request.text();

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const eventType = event?.event;

    if (eventType !== 'payment.captured' && eventType !== 'order.paid') {
      return NextResponse.json({ received: true });
    }

    const paymentEntity = event?.payload?.payment?.entity;
    const orderId =
      paymentEntity?.order_id || event?.payload?.order?.entity?.id || '';
    const paymentId = paymentEntity?.id || '';

    if (!orderId || !paymentId) {
      return NextResponse.json({ received: true });
    }

    await connectDB();
    const payment = await Payment.findOne({ razorpayOrderId: orderId }).lean();
    if (!payment || payment.status === 'paid') {
      return NextResponse.json({ received: true });
    }

    const validityDaysRaw = paymentEntity?.notes?.validityDays;
    const validityDays = validityDaysRaw ? Number(validityDaysRaw) || null : null;

    await activatePaidTenant({
      tenantId: payment.tenantId.toString(),
      orderId,
      paymentId,
      amountInr: payment.amountInr,
      planKey: payment.planKey,
      validityDays,
    });

    return NextResponse.json({ received: true, activated: true });
  } catch (error) {
    console.error('Razorpay webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
