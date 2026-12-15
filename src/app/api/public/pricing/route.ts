import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import { getOrCreateSettings } from '@/lib/pricing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    const settings = await getOrCreateSettings();

    const rules = (settings.pricingRules || []).filter((r) => r.accessMode !== 'disabled');

    return NextResponse.json({
      siteName: settings.siteName || 'High Profile Cards',
      pricingRules: rules,
    });
  } catch (error) {
    console.error('Error loading public pricing:', error);
    return NextResponse.json({ error: 'Failed to load pricing' }, { status: 500 });
  }
}
