import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import { hashPassword, signUserSession, setUserSessionCookie } from '@/lib/auth';
import { userRegisterSchema, sanitizeText } from '@/lib/validators';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = userRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration data' },
        { status: 400 }
      );
    }

    await connectDB();
    const email = parsed.data.email.toLowerCase().trim();

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const settings = await getOrCreateSettings();
    const requestedType = (parsed.data.userType || 'external').toLowerCase().trim();

    // Only allow self-signup for user types explicitly marked allowSelfSignup: true
    const allowedSelfTypes = (settings.pricingRules || []).filter(
      (r) => r.allowSelfSignup && r.accessMode !== 'disabled'
    );
    const chosenRule =
      allowedSelfTypes.find((r) => r.key === requestedType) ||
      allowedSelfTypes[0] ||
      settings.pricingRules.find((r) => r.key === 'external');

    if (!chosenRule || chosenRule.accessMode === 'disabled') {
      return NextResponse.json(
        { error: 'Self-registration is currently disabled. Please contact support.' },
        { status: 403 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await User.create({
      name: sanitizeText(parsed.data.name),
      email,
      phone: sanitizeText(parsed.data.phone || ''),
      passwordHash,
      userType: chosenRule.key,
      accessOverride: 'default',
      createdBy: 'self',
      isActive: true,
    });

    const token = await signUserSession({
      id: user._id.toString(),
      email: user.email,
    });
    await setUserSessionCookie(token);

    const access = resolveUserAccess(settings.pricingRules, user.userType, user.accessOverride);

    return NextResponse.json({
      success: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        userType: user.userType,
        accessOverride: user.accessOverride,
      },
      access,
    });
  } catch (error) {
    console.error('Error registering user:', error);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
