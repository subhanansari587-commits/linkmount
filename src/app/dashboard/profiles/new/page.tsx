import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import { getUserServerSession } from '@/lib/auth';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import TenantForm from '@/components/TenantForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create Profile | High Profile Cards',
};

export default async function CreatorNewProfilePage() {
  const session = await getUserServerSession();
  if (!session) redirect('/login');

  await connectDB();
  const [user, settings, existingCount] = await Promise.all([
    User.findById(session.id).select('-passwordHash').lean(),
    getOrCreateSettings(),
    Tenant.countDocuments({ ownerId: session.id }),
  ]);

  if (!user || !user.isActive) redirect('/login');

  const access = resolveUserAccess(
    settings.pricingRules,
    user.userType,
    user.accessOverride
  );

  const limitReached =
    access.effectiveMode === 'disabled' || existingCount >= access.maxProfiles;

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Create Your High Profile Card
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {access.effectiveMode === 'free'
              ? `Complimentary access (${access.rule.label}) — your profile will go live immediately.`
              : `Plan: ${access.rule.label} (₹${access.effectivePriceInr}). Save your card draft and complete Razorpay payment to publish.`}
          </p>
        </div>

        <Link
          href="/dashboard"
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {limitReached ? (
        <div className="p-8 bg-white border border-slate-200 rounded-3xl text-center space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Profile Limit Reached</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Your {access.rule.label} plan allows up to {access.maxProfiles} profile
            {access.maxProfiles > 1 ? 's' : ''}. You can edit your existing profile from your dashboard or contact F2 Fintech to increase your limit.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
          >
            Go to Dashboard
          </Link>
        </div>
      ) : (
        <TenantForm
          isEditing={false}
          mode="user"
          apiBase="/api/user/profiles"
          uploadUrl="/api/user/upload"
          dashboardPath="/dashboard"
          initialData={{
            name: user.name,
            displayName: user.name,
            contactEmail: user.email,
            contactPhone: user.phone || '',
          }}
        />
      )}
    </div>
  );
}
