import React from 'react';
import { redirect } from 'next/navigation';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Tenant from '@/models/Tenant';
import { getUserServerSession } from '@/lib/auth';
import { getOrCreateSettings, resolveUserAccess } from '@/lib/pricing';
import CreatorNavbar from '@/components/CreatorNavbar';

export const dynamic = 'force-dynamic';

export default async function CreatorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getUserServerSession();
  if (!session) {
    redirect('/login');
  }

  await connectDB();
  const [user, settings, profileCount] = await Promise.all([
    User.findById(session.id).select('-passwordHash').lean(),
    getOrCreateSettings(),
    Tenant.countDocuments({ ownerId: session.id }),
  ]);

  if (!user || !user.isActive) {
    redirect('/login');
  }

  const access = resolveUserAccess(
    settings.pricingRules,
    user.userType,
    user.accessOverride
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <CreatorNavbar
        userName={user.name}
        userEmail={user.email}
        planLabel={access.rule.label}
        isFreeAccess={access.effectiveMode === 'free'}
        siteName={settings.siteName || 'High Profile Cards'}
        canCreateMore={
          access.effectiveMode !== 'disabled' && profileCount < access.maxProfiles
        }
      />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
