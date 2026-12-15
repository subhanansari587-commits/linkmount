import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import Payment from '@/models/Payment';
import { getUserServerSession } from '@/lib/auth';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import { tenantCreateSchema, sanitizeText, normalizeLinkUrl } from '@/lib/validators';
import { generateTenantQrCode } from '@/lib/qr';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const user = await User.findById(session.id).select('-passwordHash').lean();
    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    const settings = await getOrCreateSettings();
    const access = resolveUserAccess(
      settings.pricingRules,
      user.userType,
      user.accessOverride
    );

    const [profiles, payments] = await Promise.all([
      Tenant.find({ ownerId: user._id }).sort({ createdAt: -1 }).lean(),
      Payment.find({ userId: user._id }).sort({ createdAt: -1 }).lean(),
    ]);

    return NextResponse.json({
      user,
      access,
      profiles,
      payments,
    });
  } catch (error) {
    console.error('Error fetching user profiles:', error);
    return NextResponse.json({ error: 'Failed to load profiles' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = tenantCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.format() },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findById(session.id).lean();
    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    const settings = await getOrCreateSettings();
    const access = resolveUserAccess(
      settings.pricingRules,
      user.userType,
      user.accessOverride
    );

    if (access.effectiveMode === 'disabled') {
      return NextResponse.json(
        { error: 'Profile creation is disabled for your account type.' },
        { status: 403 }
      );
    }

    const existingCount = await Tenant.countDocuments({ ownerId: user._id });
    if (existingCount >= access.maxProfiles) {
      return NextResponse.json(
        {
          error: `Profile limit reached (${access.maxProfiles} profile${
            access.maxProfiles > 1 ? 's' : ''
          } allowed for ${access.rule.label}).`,
        },
        { status: 403 }
      );
    }

    const data = parsed.data;
    let token = nanoid(12);
    let existing = await Tenant.findOne({ token }).lean();
    while (existing) {
      token = nanoid(12);
      existing = await Tenant.findOne({ token }).lean();
    }

    const isFree = access.effectiveMode === 'free' || access.effectivePriceInr <= 0;
    const billingStatus = isFree ? 'free' : 'pending_payment';
    const expiresAt =
      isFree && access.validityDays
        ? new Date(Date.now() + access.validityDays * 24 * 60 * 60 * 1000)
        : null;

    const newTenant = new Tenant({
      ownerId: user._id,
      billingStatus,
      planKey: access.rule.key,
      paidAmount: 0,
      name: sanitizeText(data.name),
      displayName: sanitizeText(data.displayName || ''),
      contactPhone: sanitizeText(data.contactPhone || ''),
      contactEmail: sanitizeText(data.contactEmail || ''),
      contactWebsite: sanitizeText(data.contactWebsite || ''),
      designation: sanitizeText(data.designation || ''),
      companyName: sanitizeText(data.companyName || ''),
      companyAddress: sanitizeText(data.companyAddress || ''),
      companyBio: sanitizeText(data.companyBio || ''),
      natureOfBusiness: sanitizeText(data.natureOfBusiness || ''),
      bio: sanitizeText(data.bio || ''),
      avatarPath: data.avatarPath || '',
      paymentInfo: data.paymentInfo || {},
      gallery: data.gallery || [],
      leads: [],
      token,
      links: (data.links || []).map((link, idx) => ({
        ...link,
        url: normalizeLinkUrl(link.url, link.icon),
        label: sanitizeText(link.label),
        order: link.order ?? idx,
      })),
      theme: data.theme || {},
      qr: {
        logoPath: data.qrLogoPath || '',
        color: data.qrColor || '#000000',
        imagePath: '',
        updatedAt: new Date(),
      },
      isActive: isFree,
      expiresAt,
    });

    const qrResult = await generateTenantQrCode({
      tenantId: newTenant._id.toString(),
      token,
      color: data.qrColor || '#000000',
      tenantLogoPath: data.qrLogoPath,
      defaultLogoPath: settings.defaultQrLogoPath || '',
    });

    newTenant.qr.imagePath = qrResult.imagePath;
    newTenant.qr.updatedAt = qrResult.updatedAt;
    await newTenant.save();

    return NextResponse.json({
      success: true,
      tenant: newTenant,
      requiresPayment: !isFree,
      priceInr: access.effectivePriceInr,
    });
  } catch (error) {
    console.error('Error creating user profile:', error);
    return NextResponse.json({ error: 'Failed to create profile' }, { status: 500 });
  }
}
