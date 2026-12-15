'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Add01Icon,
  Copy01Icon,
  EyeIcon,
  Edit01Icon,
  Delete01Icon,
  Download01Icon,
  Globe02Icon,
  QrCode01Icon,
  Link01Icon,
} from '@/lib/icons';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ConfirmModal';
import RazorpayPayButton from '@/components/RazorpayPayButton';

interface ProfileItem {
  _id: string;
  name: string;
  displayName?: string;
  designation?: string;
  companyName?: string;
  avatarPath?: string;
  token: string;
  isActive: boolean;
  billingStatus?: 'free' | 'paid' | 'pending_payment';
  paidAmount?: number;
  expiresAt?: string | null;
  views: number;
  leads?: Array<{ _id?: string }>;
  links?: Array<{ clicks?: number }>;
  qr?: {
    imagePath?: string;
    updatedAt?: string;
  };
}

interface UserAccessInfo {
  rule: {
    key: string;
    label: string;
    billingCycle: string;
  };
  effectiveMode: 'free' | 'paid' | 'disabled';
  effectivePriceInr: number;
  maxProfiles: number;
}

export default function CreatorDashboardPage() {
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [access, setAccess] = useState<UserAccessInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ProfileItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProfiles = useCallback(async () => {
    try {
      const res = await fetch('/api/user/profiles');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load profiles');
      setProfiles(data.profiles || []);
      setAccess(data.access || null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error loading dashboard';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/user/profiles');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load profiles');
        if (!active) return;
        setProfiles(data.profiles || []);
        setAccess(data.access || null);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Error loading dashboard';
        toast.error(msg);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/user/profiles/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete profile');

      setProfiles((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      toast.success('Profile deleted');
      setDeleteTarget(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://high-profile.f2fintech.com');

  const copyLink = (token: string) => {
    const url = `${baseUrl.replace(/\/$/, '')}/p/${token}`;
    navigator.clipboard.writeText(url);
    toast.success('Profile link copied!');
  };

  const totalViews = profiles.reduce((acc, p) => acc + (p.views || 0), 0);
  const totalClicks = profiles.reduce(
    (acc, p) =>
      acc + (p.links || []).reduce((sum, l) => sum + (l.clicks || 0), 0),
    0
  );
  const totalLeads = profiles.reduce((acc, p) => acc + (p.leads?.length || 0), 0);

  const canCreateMore =
    access &&
    access.effectiveMode !== 'disabled' &&
    profiles.length < access.maxProfiles;

  return (
    <div className="space-y-8 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            My Profile Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your digital cards, view visitor analytics &amp; leads, and download QR codes.
          </p>
        </div>

        {canCreateMore && (
          <Link
            href="/dashboard/profiles/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-sm shadow-indigo-600/20 transition self-start sm:self-auto"
          >
            <HugeiconsIcon icon={Add01Icon} size={18} color="currentColor" strokeWidth={2} />
            <span>Create New Profile</span>
          </Link>
        )}
      </div>

      {/* Plan Status Banner */}
      {access && (
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            access.effectiveMode === 'free'
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider">
                Account Plan: {access.rule.label}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  access.effectiveMode === 'free'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-600 text-white'
                }`}
              >
                {access.effectiveMode === 'free'
                  ? 'Free Access'
                  : `₹${access.effectivePriceInr} / ${access.rule.billingCycle.replace('_', ' ')}`}
              </span>
            </div>
            <p className="mt-1 text-xs opacity-80">
              {access.effectiveMode === 'free'
                ? 'Your account has complimentary profile creation enabled by F2 Fintech.'
                : 'You can build and preview your profile draft, then pay via Razorpay to publish it live.'}
            </p>
          </div>
          <div className="text-xs font-semibold shrink-0">
            Profiles Used: <span className="font-bold">{profiles.length}</span> /{' '}
            {access.maxProfiles}
          </div>
        </div>
      )}

      {/* Aggregated Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              My Profiles
            </span>
            <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <HugeiconsIcon icon={Globe02Icon} size={18} />
            </span>
          </div>
          <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {profiles.length}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Views
            </span>
            <span className="p-2 rounded-xl bg-cyan-50 text-cyan-600">
              <HugeiconsIcon icon={EyeIcon} size={18} />
            </span>
          </div>
          <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {totalViews.toLocaleString()}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Clicks
            </span>
            <span className="p-2 rounded-xl bg-violet-50 text-violet-600">
              <HugeiconsIcon icon={Link01Icon} size={18} />
            </span>
          </div>
          <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {totalClicks.toLocaleString()}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Leads Captured
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600 font-bold text-xs">
              CRM
            </span>
          </div>
          <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {totalLeads.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Profiles Grid */}
      {loading ? (
        <div className="py-16 text-center">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-slate-500">Loading your profiles...</p>
        </div>
      ) : profiles.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-slate-200 rounded-3xl bg-white shadow-xs">
          <h3 className="text-base font-bold text-slate-900">No Profiles Created Yet</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Create your High Profile Card to get a personalized page, company profile, vCard save, and QR code.
          </p>
          {canCreateMore && (
            <Link
              href="/dashboard/profiles/new"
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-sm"
            >
              <HugeiconsIcon icon={Add01Icon} size={16} />
              <span>Create My First Profile</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profiles.map((profile) => {
            const isExpired =
              profile.expiresAt && new Date(profile.expiresAt) < new Date();
            const isPendingPay = profile.billingStatus === 'pending_payment';
            const publicUrl = `${baseUrl.replace(/\/$/, '')}/p/${profile.token}`;
            const qrUrl = profile.qr?.imagePath
              ? `${profile.qr.imagePath}?v=${
                  profile.qr.updatedAt
                    ? new Date(profile.qr.updatedAt).getTime()
                    : 1
                }`
              : null;

            return (
              <div
                key={profile._id}
                className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {profile.avatarPath ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={profile.avatarPath}
                          alt={profile.name}
                          className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-sm shrink-0">
                          {(profile.displayName || profile.name).charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold text-slate-900 truncate">
                          {profile.displayName || profile.name}
                        </h2>
                        {(profile.designation || profile.companyName) && (
                          <p className="text-xs text-slate-500 truncate">
                            {profile.designation}
                            {profile.designation && profile.companyName ? ' • ' : ''}
                            {profile.companyName}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {isPendingPay ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Payment Pending
                        </span>
                      ) : isExpired ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Expired
                        </span>
                      ) : profile.isActive ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Live
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                          Disabled
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Public URL Bar */}
                  <div className="mt-4 p-2.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-indigo-600 truncate pl-1 font-semibold">
                      /p/{profile.token}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyLink(profile.token)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60 transition cursor-pointer"
                        title="Copy URL"
                      >
                        <HugeiconsIcon icon={Copy01Icon} size={15} />
                      </button>
                      {!isPendingPay && profile.isActive && (
                        <a
                          href={publicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60 transition"
                          title="Open Public Card"
                        >
                          <HugeiconsIcon icon={EyeIcon} size={15} />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* QR + Metrics */}
                  <div className="mt-4 flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50/70 border border-slate-200/70">
                    <div className="flex items-center gap-3">
                      {qrUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={qrUrl}
                          alt="QR Code"
                          className="w-12 h-12 rounded-lg bg-white p-1 object-contain shrink-0 border border-slate-200"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                          <HugeiconsIcon icon={QrCode01Icon} size={20} />
                        </div>
                      )}
                      <a
                        href={`/api/user/profiles/${profile._id}/qr?download=true`}
                        className="text-xs font-medium text-slate-600 hover:text-indigo-600 flex items-center gap-1 transition"
                      >
                        <HugeiconsIcon icon={Download01Icon} size={14} />
                        <span>QR</span>
                      </a>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-semibold text-slate-900">
                        {profile.views || 0} views
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {profile.links?.length || 0} links • {profile.leads?.length || 0} leads
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {profile.expiresAt
                          ? `${isExpired ? 'Expired' : 'Valid till'} ${new Date(
                              profile.expiresAt
                            ).toLocaleDateString()}`
                          : profile.billingStatus === 'pending_payment'
                          ? 'Awaiting payment'
                          : 'Lifetime validity'}
                      </div>
                    </div>
                  </div>

                  {(isPendingPay || isExpired) && access && access.effectiveMode === 'paid' && (
                    <div className="mt-3">
                      <RazorpayPayButton
                        tenantId={profile._id}
                        priceInr={access.effectivePriceInr}
                        profileName={profile.displayName || profile.name}
                        label={
                          isExpired
                            ? `Renew Plan (₹${access.effectivePriceInr})`
                            : undefined
                        }
                        onSuccess={loadProfiles}
                        className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    href={`/dashboard/profiles/${profile._id}`}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                  >
                    Open Dashboard
                  </Link>

                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/dashboard/profiles/${profile._id}/edit`}
                      className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition"
                      title="Edit Profile"
                    >
                      <HugeiconsIcon icon={Edit01Icon} size={16} />
                    </Link>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(profile)}
                      className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                      title="Delete Profile"
                    >
                      <HugeiconsIcon icon={Delete01Icon} size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Profile?"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Its public link and QR code will stop working immediately.`}
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        isDestructive={true}
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
