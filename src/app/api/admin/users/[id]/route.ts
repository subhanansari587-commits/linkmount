import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import { getServerSession, hashPassword } from '@/lib/auth';
import { adminUpdateUserSchema, sanitizeText } from '@/lib/validators';

export const runtime = 'nodejs';

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update data' },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (parsed.data.name !== undefined) {
      user.name = sanitizeText(parsed.data.name);
    }
    if (parsed.data.phone !== undefined) {
      user.phone = sanitizeText(parsed.data.phone);
    }
    if (parsed.data.userType !== undefined) {
      user.userType = parsed.data.userType.toLowerCase().trim();
    }
    if (parsed.data.accessOverride !== undefined) {
      user.accessOverride = parsed.data.accessOverride;
    }
    if (parsed.data.isActive !== undefined) {
      user.isActive = parsed.data.isActive;
    }
    if (parsed.data.notes !== undefined) {
      user.notes = sanitizeText(parsed.data.notes);
    }
    if (parsed.data.newPassword) {
      user.passwordHash = await hashPassword(parsed.data.newPassword);
    }

    await user.save();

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
      },
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    await connectDB();

    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    await Tenant.updateMany({ ownerId: user._id }, { $set: { ownerId: null } });
    await User.findByIdAndDelete(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting user:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
