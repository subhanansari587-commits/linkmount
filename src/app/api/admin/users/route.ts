import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import { getServerSession, hashPassword } from '@/lib/auth';
import { adminCreateUserSchema, sanitizeText } from '@/lib/validators';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const users = await User.find()
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    const profileCounts = await Tenant.aggregate<{ _id: string; count: number }>([
      { $match: { ownerId: { $ne: null } } },
      { $group: { _id: { $toString: '$ownerId' }, count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    for (const row of profileCounts) {
      countMap.set(row._id, row.count);
    }

    const enriched = users.map((u) => ({
      ...u,
      profileCount: countMap.get(u._id.toString()) || 0,
    }));

    return NextResponse.json({ users: enriched });
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json({ error: 'Failed to load users' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = adminCreateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid user data' },
        { status: 400 }
      );
    }

    await connectDB();
    const email = parsed.data.email.toLowerCase().trim();
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: 'A user with this email already exists' },
        { status: 409 }
      );
    }

    const passwordHash = parsed.data.password
      ? await hashPassword(parsed.data.password)
      : '';
    const user = await User.create({
      name: sanitizeText(parsed.data.name),
      email,
      phone: sanitizeText(parsed.data.phone || ''),
      passwordHash,
      userType: parsed.data.userType.toLowerCase().trim(),
      accessOverride: parsed.data.accessOverride ?? 'free',
      createdBy: 'admin',
      isActive: parsed.data.isActive ?? true,
      notes: sanitizeText(parsed.data.notes || ''),
    });

    return NextResponse.json({
      success: true,
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        userType: user.userType,
        accessOverride: user.accessOverride,
        createdBy: user.createdBy,
        isActive: user.isActive,
        notes: user.notes,
        createdAt: user.createdAt,
        profileCount: 0,
      },
    });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}
