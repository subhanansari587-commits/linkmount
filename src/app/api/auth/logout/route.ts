import { NextResponse } from 'next/server';
import { deleteUserSessionCookie } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST() {
  await deleteUserSessionCookie();
  return NextResponse.json({ success: true });
}
