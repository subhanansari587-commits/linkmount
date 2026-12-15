import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Admin from '@/models/Admin';
import { getServerSession, comparePassword, hashPassword } from '@/lib/auth';
import { getOrCreateSettings } from '@/lib/pricing';
import { settingsSchema, changePasswordSchema, sanitizeText } from '@/lib/validators';
import { deleteUploadedFile } from '@/lib/upload';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const settings = await getOrCreateSettings();

    return NextResponse.json({
      siteName: settings.siteName,
      defaultQrLogoPath: settings.defaultQrLogoPath || '',
      pricingRules: settings.pricingRules || [],
      adminEmail: session.email,
    });
  } catch (error) {
    console.error('Error getting settings:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve settings' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    await connectDB();

    if (body.action === 'change-password') {
      const parsed = changePasswordSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Invalid password data' },
          { status: 400 }
        );
      }

      const admin = await Admin.findById(session.id);
      if (!admin) {
        return NextResponse.json({ error: 'Admin not found' }, { status: 404 });
      }

      const isValid = await comparePassword(parsed.data.currentPassword, admin.passwordHash);
      if (!isValid) {
        return NextResponse.json(
          { error: 'Current password is incorrect' },
          { status: 400 }
        );
      }

      admin.passwordHash = await hashPassword(parsed.data.newPassword);
      await admin.save();

      return NextResponse.json({
        success: true,
        message: 'Password changed successfully',
      });
    }

    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation failed', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const settings = await getOrCreateSettings();
    const oldLogo = settings.defaultQrLogoPath || '';
    const newLogo = parsed.data.defaultQrLogoPath || '';

    if (oldLogo && oldLogo !== newLogo) {
      await deleteUploadedFile(oldLogo);
    }

    settings.siteName = sanitizeText(parsed.data.siteName);
    settings.defaultQrLogoPath = newLogo;

    if (parsed.data.pricingRules) {
      const seenKeys = new Set<string>();
      const cleanedRules = [];
      for (const rule of parsed.data.pricingRules) {
        if (seenKeys.has(rule.key)) {
          return NextResponse.json(
            { error: `Duplicate pricing rule key: "${rule.key}"` },
            { status: 400 }
          );
        }
        seenKeys.add(rule.key);
        cleanedRules.push({
          ...rule,
          label: sanitizeText(rule.label),
          description: sanitizeText(rule.description || ''),
          priceInr: rule.accessMode === 'free' ? 0 : rule.priceInr,
        });
      }
      if (cleanedRules.length === 0) {
        return NextResponse.json(
          { error: 'At least one pricing rule is required' },
          { status: 400 }
        );
      }
      settings.pricingRules = cleanedRules;
    }

    await settings.save();

    return NextResponse.json({
      success: true,
      settings,
      message: 'Settings updated successfully',
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 }
    );
  }
}
