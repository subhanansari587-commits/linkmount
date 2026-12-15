import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import EmailOtp from '@/models/EmailOtp';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import { signUserSession, setUserSessionCookie } from '@/lib/auth';
import { verifyOtpSchema, sanitizeText } from '@/lib/validators';

export const runtime = 'nodejs';

function hashOtp(email: string, otp: string): string {
  const secret =
    process.env.JWT_SECRET || 'linkmount_jwt_secret_must_be_configured_in_env';
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase().trim()}:${otp}`)
    .digest('hex');
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification input' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const otp = parsed.data.otp.trim();

    await connectDB();

    const otpDoc = await EmailOtp.findOne({ email });
    if (!otpDoc || otpDoc.consumed) {
      return NextResponse.json(
        { error: 'No active OTP found. Please request a new code.' },
        { status: 400 }
      );
    }

    if (new Date(otpDoc.expiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'OTP has expired. Please request a new code.' },
        { status: 400 }
      );
    }

    if (otpDoc.attempts >= 5) {
      return NextResponse.json(
        { error: 'Too many incorrect attempts. Please request a new OTP.' },
        { status: 429 }
      );
    }

    const expectedHash = hashOtp(email, otp);
    const expectedBuf = Buffer.from(otpDoc.otpHash, 'utf8');
    const providedBuf = Buffer.from(expectedHash, 'utf8');
    const matches =
      expectedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!matches) {
      otpDoc.attempts += 1;
      await otpDoc.save();
      return NextResponse.json(
        { error: 'Invalid verification code. Please check and try again.' },
        { status: 400 }
      );
    }

    // Atomically mark OTP as consumed so it cannot be replayed
    const consumed = await EmailOtp.findOneAndUpdate(
      { _id: otpDoc._id, consumed: false },
      { $set: { consumed: true } },
      { new: true }
    );
    if (!consumed) {
      return NextResponse.json(
        { error: 'OTP was already used. Please request a new code.' },
        { status: 400 }
      );
    }

    const settings = await getOrCreateSettings();

    // Find any unlinked legacy profiles matching this verified email
    const emailPattern = new RegExp(`^${escapeRegex(email)}$`, 'i');
    const mailtoPattern = new RegExp(`^mailto:${escapeRegex(email)}$`, 'i');
    const unlinkedMatchingProfiles = await Tenant.find({
      $and: [
        { $or: [{ ownerId: null }, { ownerId: { $exists: false } }] },
        {
          $or: [
            { contactEmail: emailPattern },
            { 'links.url': mailtoPattern },
          ],
        },
      ],
    });

    let user = await User.findOne({ email });

    if (user) {
      if (!user.isActive) {
        return NextResponse.json(
          { error: 'Your account has been disabled. Contact F2 Fintech support.' },
          { status: 403 }
        );
      }
      if (!user.emailVerified) {
        user.emailVerified = true;
        user.emailVerifiedAt = new Date();
        await user.save();
      }
    } else {
      const requestedType = (parsed.data.userType || 'external').toLowerCase().trim();
      const allowedSelfTypes = (settings.pricingRules || []).filter(
        (r) => r.allowSelfSignup && r.accessMode !== 'disabled'
      );
      const chosenRule =
        allowedSelfTypes.find((r) => r.key === requestedType) ||
        allowedSelfTypes[0] ||
        settings.pricingRules.find((r) => r.key === 'external');

      if (!chosenRule || chosenRule.accessMode === 'disabled') {
        return NextResponse.json(
          { error: 'Account creation is currently disabled. Please contact support.' },
          { status: 403 }
        );
      }

      const matchedProfileName =
        unlinkedMatchingProfiles[0]?.displayName ||
        unlinkedMatchingProfiles[0]?.name ||
        '';
      const fallbackName = email.split('@')[0] || 'User';
      const resolvedName = sanitizeText(
        parsed.data.name?.trim() || matchedProfileName || fallbackName
      );

      user = await User.create({
        name: resolvedName,
        email,
        phone: sanitizeText(parsed.data.phone || ''),
        passwordHash: '',
        emailVerified: true,
        emailVerifiedAt: new Date(),
        userType: chosenRule.key,
        accessOverride: 'default',
        createdBy: 'self',
        isActive: true,
      });
    }

    // Auto-link any unlinked existing profiles matching this verified email
    let linkedExistingProfiles = 0;
    if (unlinkedMatchingProfiles.length > 0) {
      const result = await Tenant.updateMany(
        {
          _id: { $in: unlinkedMatchingProfiles.map((p) => p._id) },
          $or: [{ ownerId: null }, { ownerId: { $exists: false } }],
        },
        { $set: { ownerId: user._id } }
      );
      linkedExistingProfiles = result.modifiedCount || 0;
    }

    const sessionToken = await signUserSession({
      id: user._id.toString(),
      email: user.email,
    });
    await setUserSessionCookie(sessionToken);

    const access = resolveUserAccess(
      settings.pricingRules,
      user.userType,
      user.accessOverride
    );

    return NextResponse.json({
      success: true,
      linkedExistingProfiles,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        userType: user.userType,
      },
      access,
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    return NextResponse.json(
      { error: 'Failed to verify OTP' },
      { status: 500 }
    );
  }
}
