import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { getUserServerSession } from '@/lib/auth';
import {
  processAndSaveImage,
  deleteUploadedFile,
  MAX_FILE_SIZE,
  MAX_BG_FILE_SIZE,
  UploadType,
} from '@/lib/upload';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const session = await getUserServerSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const user = await User.findById(session.id).lean();
    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const type = (formData.get('type') as UploadType) || 'avatar';
    const oldPath = formData.get('oldPath') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const allowedTypes: UploadType[] = ['avatar', 'logo', 'bg-desktop', 'bg-mobile', 'gallery'];
    if (!allowedTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Invalid upload type.' },
        { status: 400 }
      );
    }

    const isLargeType = type.startsWith('bg-') || type === 'gallery';
    const maxLimit = isLargeType ? MAX_BG_FILE_SIZE : MAX_FILE_SIZE;
    if (file.size > maxLimit) {
      return NextResponse.json(
        { error: `File size exceeds maximum permitted limit of ${isLargeType ? '5MB' : '2MB'}.` },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { relativePath } = await processAndSaveImage(buffer, type);

    if (oldPath && oldPath !== relativePath) {
      await deleteUploadedFile(oldPath);
    }

    return NextResponse.json({
      success: true,
      path: relativePath,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'File upload failed';
    console.error('User upload error:', error);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
