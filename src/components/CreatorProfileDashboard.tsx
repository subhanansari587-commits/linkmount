'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Copy01Icon,
  Download01Icon,
  Edit01Icon,
  EyeIcon,
  Link01Icon,
} from '@/lib/icons';
import { toast } from 'sonner';
import RazorpayPayButton from './RazorpayPayButton';

interface LinkItem {
  _id: string;
  label: string;
  url: string;
  icon: string;
  enabled: boolean;
  clicks: number;
}

interface LeadItem {
  _id?: string;
  name: string;
  phone: string;
  email?: string;
  note?: string;
  createdAt?: string;
}

interface ProfileData {
  _id: string;
  name: string;
  displayName?: string;
  designation?: string;
  companyName?: string;
  companyAddress?: string;
  companyBio?: string;
  natureOfBusiness?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactWebsite?: string;
  avatarPath?: string;
  token: string;
  isActive: boolean;
  billingStatus?: 'free' | 'paid' | 'pending_payment';
  paidAmount?: number;
  planKey?: string;
  expiresAt?: string | null;
  views: number;
  links: LinkItem[];
  leads: LeadItem[];
  qr?: {
    imagePath?: string;
    updatedAt?: string;
  };
}

interface CreatorProfileDashboardProps {
  profile: ProfileData;
  priceInr: number;
  planLabel: string;
  baseUrl: string;
}

export default function CreatorProfileDashboard({
  profile: initialProfile,
  priceInr,
  planLabel,
  baseUrl,
}: CreatorProfileDashboardProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData>(initialProfile);
  const [leadSearch, setLeadSearch] = useState('');

  const refreshProfile = async () => {
    try {
      const res = await fetch(`/api/user/profiles/${profile._id}`);
      const data = await res.json();
      if (res.ok && data.tenant) {
        setProfile(data.tenant);
      }
      router.refresh();
    } catch {
      router.refresh();
    }
  };

  const publicUrl = `${baseUrl.replace(/\/$/, '')}/p/${profile.token}`;
  const isPendingPay = profile.billingStatus === 'pending_payment';
  const isExpired = Boolean(
    profile.expiresAt && new Date(profile.expiresAt) < new Date()
  );
  const totalClicks = (profile.links || []).reduce(
    (sum, l) => sum + (l.clicks || 0),
    0
  );
  const ctr =
    profile.views > 0 ? ((totalClicks / profile.views) * 100).toFixed(1) : '0.0';
  const maxLinkClicks = Math.max(
    1,
    ...(profile.links || []).map((l) => l.clicks || 0)
  );

  const leads = profile.leads || [];
  const filteredLeads = leads.filter((l) => {
    if (!leadSearch.trim()) return true;
    const q = leadSearch.toLowerCase();
    return (
      l.name.toLowerCase().includes(q) ||
      l.phone.toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      (l.note || '').toLowerCase().includes(q)
    );
  });

  const copyPublicUrl = () => {
    navigator.clipboard.writeText(publicUrl);
    toast.success('Public card URL copied!');
  };

  const exportLeadsCsv = () => {
    if (leads.length === 0) {
      toast.info('No leads to export yet');
      return;
    }
    const headers = ['Name', 'Phone', 'Email', 'Note', 'Date'];
    const rows = leads.map((l) => [
      `"${(l.name || '').replace(/"/g, '""')}"`,
      `"${(l.phone || '').replace(/"/g, '""')}"`,
      `"${(l.email || '').replace(/"/g, '""')}"`,
      `"${(l.note || '').replace(/"/g, '""')}"`,
      `"${l.createdAt ? new Date(l.createdAt).toLocaleString() : ''}"`,
    ]);
    const csv =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = encodeURI(csv);
    a.download = `${(profile.name || 'profile').replace(/[^a-z0-9_-]/gi, '_')}_leads.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success('Leads exported to CSV!');
  };

  const qrUrl = profile.qr?.imagePath
    ? `${profile.qr.imagePath}?v=${
        profile.qr.updatedAt ? new Date(profile.qr.updatedAt).getTime() : 1
      }`
    : null;

  return (
    <div className="space-y-8 animate-in fade-in duration-150">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {profile.avatarPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarPath}
              alt={profile.displayName || profile.name}
              className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0 shadow-xs"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xl flex items-center justify-center shrink-0">
              {(profile.displayName || profile.name).charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                {profile.displayName || profile.name}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                  isPendingPay
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : isExpired
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : profile.isActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {isPendingPay
                  ? 'Pending Payment'
                  : isExpired
                  ? 'Expired'
                  : profile.isActive
                  ? 'Live'
                  : 'Inactive'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {profile.billingStatus === 'paid'
                  ? `Paid (₹${profile.paidAmount || priceInr})`
                  : profile.billingStatus === 'pending_payment'
                  ? planLabel
                  : 'Free'}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                {profile.expiresAt
                  ? `${isExpired ? 'Expired on' : 'Valid until'} ${new Date(
                      profile.expiresAt
                    ).toLocaleDateString()}`
                  : isPendingPay
                  ? ''
                  : '• Lifetime validity'}
              </span>
            </div>
            {(profile.designation || profile.companyName) && (
              <p className="text-xs text-slate-500 mt-0.5">
                {profile.designation}
                {profile.designation && profile.companyName ? ' • ' : ''}
                {profile.companyName}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard"
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← All Profiles
          </Link>
          <Link
            href={`/dashboard/profiles/${profile._id}/edit`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
          >
            <HugeiconsIcon icon={Edit01Icon} size={15} />
            <span>Edit Profile</span>
          </Link>
          {!isPendingPay && !isExpired && profile.isActive && (
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
            >
              <HugeiconsIcon icon={EyeIcon} size={15} />
              <span>View Live Card</span>
            </a>
          )}
        </div>
      </div>

      {/* Payment / Renewal Banner */}
      {(isPendingPay || isExpired) && priceInr > 0 && (
        <div className="p-5 rounded-3xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-amber-950">
              {isExpired
                ? 'Your Plan Has Expired — Renew to Reactivate Card'
                : 'Complete Payment to Publish Your High Profile Card'}
            </h2>
            <p className="mt-1 text-xs text-amber-800">
              {isExpired
                ? `This card expired on ${new Date(
                    profile.expiresAt!
                  ).toLocaleDateString()} and is currently showing Link Expired to visitors. Renew via Razorpay (₹${priceInr}) to make it live again.`
                : `Your profile draft is saved, but the public URL and QR code stay inactive until Razorpay payment (₹${priceInr}) is completed.`}
            </p>
          </div>
          <RazorpayPayButton
            tenantId={profile._id}
            priceInr={priceInr}
            profileName={profile.displayName || profile.name}
            label={isExpired ? `Renew Plan (₹${priceInr})` : undefined}
            onSuccess={refreshProfile}
            className="shrink-0 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm cursor-pointer"
          />
        </div>
      )}

      {/* Analytics Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Profile Views
          </span>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {(profile.views || 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Unique session visits</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Link Clicks
          </span>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {totalClicks.toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Across {profile.links?.length || 0} links</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Click Rate (CTR)
          </span>
          <div className="mt-2 text-3xl font-extrabold text-indigo-600">{ctr}%</div>
          <p className="mt-1 text-[11px] text-slate-400">Clicks per profile view</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Captured Leads
          </span>
          <div className="mt-2 text-3xl font-extrabold text-emerald-600">
            {leads.length}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Visitor contact exchanges</p>
        </div>
      </div>

      {/* Main Content Grid: Links Analytics + QR & Company Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Per-Link Click Analytics (7/12) */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <HugeiconsIcon icon={Link01Icon} size={18} color="#4f46e5" />
              <span>Link Click Performance</span>
            </h2>
            <Link
              href={`/dashboard/profiles/${profile._id}/edit`}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Manage Links
            </Link>
          </div>

          {!profile.links || profile.links.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
              No links added yet. Edit your profile to add website, WhatsApp, or social links.
            </div>
          ) : (
            <div className="space-y-3">
              {profile.links.map((link) => {
                const pct = Math.round(((link.clicks || 0) / maxLinkClicks) * 100);
                return (
                  <div
                    key={link._id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {link.label || 'Untitled Link'}
                          </span>
                          {!link.enabled && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 text-slate-600">
                              Hidden
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">{link.url}</p>
                      </div>
                      <span className="text-xs font-extrabold text-indigo-600 shrink-0">
                        {link.clicks || 0} clicks
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all"
                        style={{ width: `${link.clicks ? Math.max(6, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Share URL, QR & Company Profile Summary (5/12) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Public Link & QR Card */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Share &amp; QR Code</h2>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-indigo-600 truncate font-semibold">
                {publicUrl}
              </span>
              <button
                type="button"
                onClick={copyPublicUrl}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <HugeiconsIcon icon={Copy01Icon} size={13} />
                <span>Copy</span>
              </button>
            </div>

            {qrUrl && (
              <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrUrl}
                  alt="Profile QR Code"
                  className="w-40 h-40 rounded-xl bg-white p-2 object-contain border border-slate-200 shadow-xs"
                />
                <a
                  href={`/api/user/profiles/${profile._id}/qr?download=true`}
                  className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                >
                  <HugeiconsIcon icon={Download01Icon} size={15} />
                  <span>Download High-Res PNG</span>
                </a>
              </div>
            )}
          </div>

          {/* Company Profile Visibility Status */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Company Profile</h2>
              <Link
                href={`/dashboard/profiles/${profile._id}/edit`}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Update Details
              </Link>
            </div>

            {profile.companyName || profile.companyBio || profile.companyAddress ? (
              <div className="space-y-2 text-xs text-slate-600">
                {profile.companyName && (
                  <div>
                    <span className="font-bold text-slate-800">{profile.companyName}</span>
                    {profile.natureOfBusiness && (
                      <span className="text-slate-500"> — {profile.natureOfBusiness}</span>
                    )}
                  </div>
                )}
                {profile.companyBio && (
                  <p className="line-clamp-3 text-slate-600">{profile.companyBio}</p>
                )}
                {profile.companyAddress && (
                  <p className="text-[11px] text-slate-500">{profile.companyAddress}</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No company details added yet. Add them in Business &amp; Payments tab so visitors can view your Company Profile.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Captured Leads Table */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Visitor Leads ({leads.length})
            </h2>
            <p className="text-xs text-slate-500">
              Contacts submitted by visitors using the &quot;Exchange&quot; button on your card.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={leadSearch}
              onChange={(e) => setLeadSearch(e.target.value)}
              placeholder="Search leads..."
              className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={exportLeadsCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              <HugeiconsIcon icon={Download01Icon} size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {filteredLeads.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
            {leads.length === 0
              ? 'No leads captured yet. Share your card link or QR code to start receiving contacts.'
              : 'No leads match your search.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.map((lead, idx) => (
                  <tr key={lead._id || idx} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{lead.name}</td>
                    <td className="px-4 py-3">
                      <a href={`tel:${lead.phone}`} className="text-indigo-600 hover:underline">
                        {lead.phone}
                      </a>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{lead.email || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                      {lead.note || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {lead.createdAt
                        ? new Date(lead.createdAt).toLocaleDateString()
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
