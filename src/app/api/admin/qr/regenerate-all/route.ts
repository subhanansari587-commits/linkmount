import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Tenant from '@/models/Tenant';
import Settings from '@/models/Settings';
import { getServerSession } from '@/lib/auth';
import { generateTenantQrCode } from '@/lib/qr';
import { getBaseUrl } from '@/lib/domain';

export const runtime = 'nodejs';

export async function POST() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const settings = await Settings.findOne().lean();
    const defaultLogo = settings?.defaultQrLogoPath || '';
    const tenants = await Tenant.find({});

    let updatedCount = 0;
    for (const tenant of tenants) {
      const qrResult = await generateTenantQrCode({
        tenantId: tenant._id.toString(),
        token: tenant.token,
        color: tenant.qr?.color || '#000000',
        tenantLogoPath: tenant.qr?.logoPath,
        defaultLogoPath: defaultLogo,
      });

      tenant.qr.imagePath = qrResult.imagePath;
      tenant.qr.updatedAt = qrResult.updatedAt;
      await tenant.save();
      updatedCount += 1;
    }

    return NextResponse.json({
      success: true,
      updatedCount,
      baseUrl: getBaseUrl(),
    });
  } catch (error) {
    console.error('Error regenerating all QR codes:', error);
    return NextResponse.json(
      { error: 'Failed to regenerate QR codes' },
      { status: 500 }
    );
  }
}
