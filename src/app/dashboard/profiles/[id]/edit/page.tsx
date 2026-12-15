import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import connectDB from '@/lib/db';
import Tenant from '@/models/Tenant';
import { getUserServerSession } from '@/lib/auth';
import TenantForm from '@/components/TenantForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit Profile | High Profile Cards',
};

export default async function CreatorEditProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getUserServerSession();
  if (!session) redirect('/login');

  const { id } = await params;
  await connectDB();

  const tenant = await Tenant.findOne({ _id: id, ownerId: session.id }).lean();
  if (!tenant) {
    notFound();
  }

  const serializedTenant = JSON.parse(JSON.stringify(tenant));

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Edit Profile: {tenant.displayName || tenant.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Update your bio, company profile, links, gallery, theme, and QR settings.
          </p>
        </div>

        <Link
          href={`/dashboard/profiles/${id}`}
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start"
        >
          ← Back to Profile Dashboard
        </Link>
      </div>

      <TenantForm
        initialData={serializedTenant}
        isEditing={true}
        mode="user"
        apiBase="/api/user/profiles"
        uploadUrl="/api/user/upload"
        dashboardPath={`/dashboard/profiles/${id}`}
      />
    </div>
  );
}
