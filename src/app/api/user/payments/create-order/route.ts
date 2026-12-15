import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import Payment from '@/models/Payment';
import { getUserServerSession } from '@/lib/auth';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import { createRazorpayOrder, getRazorpayConfig } from '@/lib/razorpay';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const tenantId = String(body.tenantId || '').trim();
    if (!tenantId) {
      return NextResponse.json({ error: 'Profile ID is required' }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(session.id).lean();
    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    const tenant = await Tenant.findOne({ _id: tenantId, ownerId: user._id });
    if (!tenant) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const settings = await getOrCreateSettings();
    const access = resolveUserAccess(
      settings.pricingRules,
      user.userType,
      user.accessOverride
    );

    if (access.effectiveMode === 'disabled') {
      return NextResponse.json(
        { error: 'Profile activation is disabled for your user type.' },
        { status: 403 }
      );
    }

    if (access.effectiveMode === 'free' || access.effectivePriceInr <= 0) {
      tenant.billingStatus = 'free';
      tenant.isActive = true;
      tenant.planKey = access.rule.key;
      tenant.paidAmount = 0;
      if (access.validityDays) {
        tenant.expiresAt = new Date(
          Date.now() + access.validityDays * 24 * 60 * 60 * 1000
        );
      }
      await tenant.save();

      return NextResponse.json({
        success: true,
        freeActivated: true,
        tenant,
      });
    }

    const amountInr = access.effectivePriceInr;
    const amountPaise = Math.round(amountInr * 100);
    const receipt = `hp_${tenant._id.toString().slice(-8)}_${Date.now()}`;

    const order = await createRazorpayOrder({
      amountPaise,
      receipt,
      notes: {
        tenantId: tenant._id.toString(),
        userId: user._id.toString(),
        planKey: access.rule.key,
        validityDays: access.validityDays ? String(access.validityDays) : '',
      },
    });

    await Payment.create({
      userId: user._id,
      tenantId: tenant._id,
      planKey: access.rule.key,
      amountInr,
      amountPaise,
      currency: order.currency || 'INR',
      razorpayOrderId: order.id,
      status: 'created',
    });

    tenant.razorpayOrderId = order.id;
    tenant.planKey = access.rule.key;
    await tenant.save();

    const { publicKeyId } = getRazorpayConfig();

    return NextResponse.json({
      success: true,
      freeActivated: false,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency || 'INR',
      keyId: publicKeyId,
      planLabel: access.rule.label,
      prefill: {
        name: user.name,
        email: user.email,
        contact: user.phone || '',
      },
    });
  } catch (error) {
    console.error('Create Razorpay order error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to create payment order';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
