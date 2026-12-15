import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import Settings from '@/models/Settings';
import { getUserServerSession } from '@/lib/auth';
import { tenantUpdateSchema, sanitizeText, normalizeLinkUrl } from '@/lib/validators';
import { generateTenantQrCode } from '@/lib/qr';
import { deleteUploadedFile } from '@/lib/upload';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    await connectDB();

    const tenant = await Tenant.findOne({ _id: id, ownerId: session.id }).lean();
    if (!tenant) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    return NextResponse.json({ tenant });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = tenantUpdateSchema.safeParse(body);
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

    const tenant = await Tenant.findOne({ _id: id, ownerId: user._id });
    if (!tenant) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const data = parsed.data;

    if (data.avatarPath !== undefined && data.avatarPath !== tenant.avatarPath) {
      if (tenant.avatarPath) {
        await deleteUploadedFile(tenant.avatarPath);
      }
      tenant.avatarPath = data.avatarPath;
    }

    const oldQrLogo = tenant.qr?.logoPath || '';
    const newQrLogo = data.qrLogoPath ?? oldQrLogo;
    if (newQrLogo !== oldQrLogo && oldQrLogo) {
      await deleteUploadedFile(oldQrLogo);
    }

    const oldBgDesktop = tenant.theme?.bgDesktopImage || '';
    const newBgDesktop = data.theme?.bgDesktopImage ?? oldBgDesktop;
    if (oldBgDesktop && oldBgDesktop !== newBgDesktop) {
      await deleteUploadedFile(oldBgDesktop);
    }

    const oldBgMobile = tenant.theme?.bgMobileImage || '';
    const newBgMobile = data.theme?.bgMobileImage ?? oldBgMobile;
    if (oldBgMobile && oldBgMobile !== newBgMobile) {
      await deleteUploadedFile(oldBgMobile);
    }

    const qrColorChanged = data.qrColor && data.qrColor !== tenant.qr?.color;
    const qrLogoChanged = newQrLogo !== oldQrLogo;

    tenant.name = sanitizeText(data.name);
    tenant.displayName = sanitizeText(data.displayName || '');
    tenant.contactPhone = sanitizeText(data.contactPhone || '');
    tenant.contactEmail = sanitizeText(data.contactEmail || '');
    tenant.contactWebsite = sanitizeText(data.contactWebsite || '');
    tenant.designation = sanitizeText(data.designation || '');
    tenant.companyName = sanitizeText(data.companyName || '');
    tenant.companyAddress = sanitizeText(data.companyAddress || '');
    tenant.companyBio = sanitizeText(data.companyBio || '');
    tenant.natureOfBusiness = sanitizeText(data.natureOfBusiness || '');
    tenant.bio = sanitizeText(data.bio || '');
    if (data.paymentInfo !== undefined) {
      tenant.paymentInfo = data.paymentInfo;
    }
    if (data.gallery !== undefined) {
      tenant.gallery = data.gallery;
    }
    if (data.leads !== undefined) {
      tenant.leads = data.leads;
    }

    // Never allow unpaid profiles to self-activate without Razorpay verification
    if (tenant.billingStatus === 'pending_payment') {
      tenant.isActive = false;
    } else if (data.isActive !== undefined) {
      tenant.isActive = data.isActive;
    }

    tenant.theme = data.theme || tenant.theme;

    const existingClicksMap = new Map<string, number>();
    for (const l of tenant.links) {
      if (l._id) {
        existingClicksMap.set(l._id.toString(), l.clicks || 0);
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tenant.links = (data.links || []).map((link: any, idx: number) => ({
      _id: link._id,
      label: sanitizeText(link.label),
      url: normalizeLinkUrl(link.url, link.icon),
      icon: link.icon || 'link',
      enabled: link.enabled ?? true,
      order: link.order ?? idx,
      clicks: link._id ? existingClicksMap.get(link._id.toString()) || 0 : 0,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    })) as any;

    tenant.qr.color = data.qrColor || tenant.qr.color || '#000000';
    tenant.qr.logoPath = newQrLogo;

    if (qrColorChanged || qrLogoChanged || !tenant.qr.imagePath) {
      const settings = await Settings.findOne().lean();
      const defaultLogo = settings?.defaultQrLogoPath || '';

      const qrResult = await generateTenantQrCode({
        tenantId: tenant._id.toString(),
        token: tenant.token,
        color: tenant.qr.color,
        tenantLogoPath: tenant.qr.logoPath,
        defaultLogoPath: defaultLogo,
      });

      tenant.qr.imagePath = qrResult.imagePath;
      tenant.qr.updatedAt = qrResult.updatedAt;
    }

    await tenant.save();

    return NextResponse.json({
      success: true,
      tenant,
    });
  } catch (error) {
    console.error('Error updating user profile:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    await connectDB();

    const tenant = await Tenant.findOne({ _id: id, ownerId: session.id });
    if (!tenant) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    if (tenant.avatarPath) await deleteUploadedFile(tenant.avatarPath);
    if (tenant.qr?.logoPath) await deleteUploadedFile(tenant.qr.logoPath);
    if (tenant.qr?.imagePath) await deleteUploadedFile(tenant.qr.imagePath);
    if (tenant.theme?.bgDesktopImage) await deleteUploadedFile(tenant.theme.bgDesktopImage);
    if (tenant.theme?.bgMobileImage) await deleteUploadedFile(tenant.theme.bgMobileImage);

    await Tenant.findByIdAndDelete(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting user profile:', error);
    return NextResponse.json({ error: 'Failed to delete profile' }, { status: 500 });
  }
}
