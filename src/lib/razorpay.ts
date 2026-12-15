import crypto from 'crypto';
import Tenant from '@/models/Tenant';
import Payment from '@/models/Payment';

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  publicKeyId: string;
  webhookSecret: string;
}

export function getRazorpayConfig(): RazorpayConfig {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const publicKeyId =
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() || keyId;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';

  return { keyId, keySecret, publicKeyId, webhookSecret };
}

export interface CreateOrderInput {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export async function createRazorpayOrder({
  amountPaise,
  receipt,
  notes,
}: CreateOrderInput): Promise<RazorpayOrderResponse> {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    throw new Error(
      'Razorpay keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
    );
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes: notes || {},
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.description || data?.error?.code || 'Failed to create Razorpay order'
    );
  }

  return data as RazorpayOrderResponse;
}

export function verifyRazorpayPaymentSignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const { keySecret } = getRazorpayConfig();
  if (!keySecret || !orderId || !paymentId || !signature) return false;

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  const { webhookSecret } = getRazorpayConfig();
  if (!webhookSecret || !signature) return false;

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function activatePaidTenant({
  tenantId,
  orderId,
  paymentId,
  signature = '',
  amountInr,
  planKey,
  validityDays,
}: {
  tenantId: string;
  orderId: string;
  paymentId: string;
  signature?: string;
  amountInr: number;
  planKey: string;
  validityDays: number | null;
}) {
  const now = new Date();
  let expiresAt: Date | null = null;
  if (validityDays) {
    const existing = await Tenant.findById(tenantId).select('expiresAt').lean();
    const baseTime =
      existing?.expiresAt && new Date(existing.expiresAt).getTime() > now.getTime()
        ? new Date(existing.expiresAt).getTime()
        : now.getTime();
    expiresAt = new Date(baseTime + validityDays * 24 * 60 * 60 * 1000);
  }

  await Payment.findOneAndUpdate(
    { razorpayOrderId: orderId },
    {
      razorpayPaymentId: paymentId,
      razorpaySignature: signature,
      status: 'paid',
      paidAt: now,
    }
  );

  const tenant = await Tenant.findByIdAndUpdate(
    tenantId,
    {
      billingStatus: 'paid',
      isActive: true,
      paidAmount: amountInr,
      planKey,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      paidAt: now,
      ...(expiresAt ? { expiresAt } : {}),
    },
    { new: true }
  );

  return tenant;
}
