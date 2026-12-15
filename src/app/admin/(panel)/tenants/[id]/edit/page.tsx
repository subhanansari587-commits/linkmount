import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import connectDB from '@/lib/db';
import Tenant from '@/models/Tenant';
import User from '@/models/User';
import TenantForm from '@/components/TenantForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit Link Page | Admin | High Profile Cards',
};

export default async function EditTenantPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connectDB();

  const [tenant, users] = await Promise.all([
    Tenant.findById(id).lean(),
    User.find().select('name email userType').sort({ createdAt: -1 }).lean(),
  ]);

  if (!tenant) {
    notFound();
  }

  const serializedTenant = JSON.parse(JSON.stringify(tenant));
  const serializedOwners = JSON.parse(JSON.stringify(users));

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Edit Link Page: {tenant.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Modify links, theme styling, QR options, ownership, or manage active status.
        </p>
      </div>

      <TenantForm
        initialData={serializedTenant}
        isEditing={true}
        mode="admin"
        owners={serializedOwners}
      />
    </div>
  );
}
