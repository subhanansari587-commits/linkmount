import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { getUserServerSession } from '@/lib/auth';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';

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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const settings = await getOrCreateSettings();
    const access = resolveUserAccess(settings.pricingRules, user.userType, user.accessOverride);

    return NextResponse.json({
      user,
      access,
    });
  } catch (error) {
    console.error('Auth me error:', error);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}
