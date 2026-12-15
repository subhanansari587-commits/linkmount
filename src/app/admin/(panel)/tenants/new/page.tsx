import React from 'react';
import type { Metadata } from 'next';
import connectDB from '@/lib/db';
import User from '@/models/User';
import TenantForm from '@/components/TenantForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create New Link Page | Admin | High Profile Cards',
};

export default async function NewTenantPage() {
  await connectDB();
  const users = await User.find()
    .select('name email userType')
    .sort({ createdAt: -1 })
    .lean();

  const serializedOwners = JSON.parse(JSON.stringify(users));

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Create New Link Page
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure page details, destination links, theme styling, and customized QR code.
        </p>
      </div>

      <TenantForm isEditing={false} mode="admin" owners={serializedOwners} />
    </div>
  );
}
