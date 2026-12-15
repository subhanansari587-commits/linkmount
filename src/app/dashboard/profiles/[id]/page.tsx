import React from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import { getUserServerSession } from '@/lib/auth';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import { getBaseUrl } from '@/lib/domain';
import CreatorProfileDashboard from '@/components/CreatorProfileDashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Profile Dashboard | High Profile Cards',
};

export default async function CreatorProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getUserServerSession();
  if (!session) redirect('/login');

  const { id } = await params;
  await connectDB();

  const [user, tenant, settings] = await Promise.all([
    User.findById(session.id).select('-passwordHash').lean(),
    Tenant.findOne({ _id: id, ownerId: session.id }).lean(),
    getOrCreateSettings(),
  ]);

  if (!user || !user.isActive) redirect('/login');
  if (!tenant) notFound();

  const access = resolveUserAccess(
    settings.pricingRules,
    user.userType,
    user.accessOverride
  );

  const serializedProfile = JSON.parse(JSON.stringify(tenant));

  return (
    <CreatorProfileDashboard
      profile={serializedProfile}
      priceInr={access.effectivePriceInr}
      planLabel={access.rule.label}
      baseUrl={getBaseUrl()}
    />
  );
}
