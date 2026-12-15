import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import EmailOtp from '@/models/EmailOtp';
import { sendOtpEmail } from '@/lib/mailer';
import { sendOtpSchema } from '@/lib/validators';
import { checkRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

const OTP_COOLDOWN_MS = 45 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;

function hashOtp(email: string, otp: string): string {
  const secret =
    process.env.JWT_SECRET || 'linkmount_jwt_secret_must_be_configured_in_env';
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase().trim()}:${otp}`)
    .digest('hex');
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid email is required' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';

    const ipLimit = checkRateLimit(`otp_ip:${ip}`, 15, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          error: `Too many OTP requests. Try again in ${ipLimit.resetInSeconds}s.`,
        },
        { status: 429 }
      );
    }

    await connectDB();

    const existingUser = await User.findOne({ email }).select('isActive').lean();
    if (existingUser && !existingUser.isActive) {
      return NextResponse.json(
        { error: 'Your account has been disabled. Contact F2 Fintech support.' },
        { status: 403 }
      );
    }

    const existingOtp = await EmailOtp.findOne({ email }).lean();
    if (existingOtp && !existingOtp.consumed && existingOtp.lastSentAt) {
      const elapsed = Date.now() - new Date(existingOtp.lastSentAt).getTime();
      if (elapsed < OTP_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return NextResponse.json(
          { error: `Please wait ${waitSec}s before requesting another OTP.` },
          { status: 429 }
        );
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashOtp(email, otp);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await EmailOtp.findOneAndUpdate(
      { email },
      {
        email,
        otpHash,
        attempts: 0,
        consumed: false,
        lastSentAt: now,
        expiresAt,
      },
      { upsert: true, new: true }
    );

    const mailResult = await sendOtpEmail(email, otp);

    return NextResponse.json({
      success: true,
      isExistingUser: Boolean(existingUser),
      cooldownSeconds: 45,
      devFallback: Boolean(mailResult.devFallback),
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    const msg = error instanceof Error ? error.message : 'Failed to send OTP';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
