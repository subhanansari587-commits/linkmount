import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import Payment from '@/models/Payment';
import { getUserServerSession } from '@/lib/auth';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import {
  activatePaidTenant,
  verifyRazorpayPaymentSignature,
} from '@/lib/razorpay';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const tenantId = String(body.tenantId || '').trim();
    const orderId = String(body.razorpay_order_id || '').trim();
    const paymentId = String(body.razorpay_payment_id || '').trim();
    const signature = String(body.razorpay_signature || '').trim();

    if (!tenantId || !orderId || !paymentId || !signature) {
      return NextResponse.json(
        { error: 'Incomplete Razorpay payment verification payload' },
        { status: 400 }
      );
    }

    const isValidSig = verifyRazorpayPaymentSignature({
      orderId,
      paymentId,
      signature,
    });
    if (!isValidSig) {
      return NextResponse.json(
        { error: 'Invalid payment signature' },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findById(session.id).lean();
    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    const tenant = await Tenant.findOne({ _id: tenantId, ownerId: user._id }).lean();
    if (!tenant) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const payment = await Payment.findOne({
      razorpayOrderId: orderId,
      userId: user._id,
      tenantId: tenant._id,
    }).lean();
    if (!payment) {
      return NextResponse.json({ error: 'Order record not found' }, { status: 404 });
    }

    const settings = await getOrCreateSettings();
    const access = resolveUserAccess(
      settings.pricingRules,
      user.userType,
      user.accessOverride
    );

    const updatedTenant = await activatePaidTenant({
      tenantId: tenant._id.toString(),
      orderId,
      paymentId,
      signature,
      amountInr: payment.amountInr,
      planKey: payment.planKey || access.rule.key,
      validityDays: access.validityDays,
    });

    return NextResponse.json({
      success: true,
      tenant: updatedTenant,
    });
  } catch (error) {
    console.error('Verify Razorpay payment error:', error);
    return NextResponse.json(
      { error: 'Payment verification failed' },
      { status: 500 }
    );
  }
}
