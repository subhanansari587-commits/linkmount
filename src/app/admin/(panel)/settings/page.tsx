'use client';

import React, { useState, useEffect } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Settings01Icon,
  Upload01Icon,
  Delete01Icon,
  LogOut01Icon,
  Add01Icon,
  RefreshIcon,
} from '@/lib/icons';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ConfirmModal';
import type { IPricingRule, PricingAccessMode, BillingCycle } from '@/models/Settings';

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [siteName, setSiteName] = useState('High Profile Cards');
  const [defaultQrLogoPath, setDefaultQrLogoPath] = useState('');
  const [pricingRules, setPricingRules] = useState<IPricingRule[]>([]);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [showRemoveLogoModal, setShowRemoveLogoModal] = useState(false);
  const [regeneratingQr, setRegeneratingQr] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/settings');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fetch settings');
        if (!active) return;

        setSiteName(data.siteName || 'High Profile Cards');
        setDefaultQrLogoPath(data.defaultQrLogoPath || '');
        setPricingRules(data.pricingRules || []);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Error loading settings';
        toast.error(msg);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo file size must be less than 2MB.');
      return;
    }

    setUploadingLogo(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'logo');
    if (defaultQrLogoPath) {
      formData.append('oldPath', defaultQrLogoPath);
    }

    try {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setDefaultQrLogoPath(data.path);
      toast.success('Logo uploaded. Click "Save Settings & Pricing" to persist.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload logo';
      toast.error(msg);
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleConfirmRemoveLogo = () => {
    setDefaultQrLogoPath('');
    setShowRemoveLogoModal(false);
    toast.info('Logo removed. Remember to click "Save Settings & Pricing".');
  };

  const updateRule = (index: number, patch: Partial<IPricingRule>) => {
    setPricingRules((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const updated = { ...r, ...patch };
        if (patch.accessMode === 'free') {
          updated.priceInr = 0;
        }
        return updated;
      })
    );
  };

  const addPricingRule = () => {
    const suffix = pricingRules.length + 1;
    setPricingRules((prev) => [
      ...prev,
      {
        key: `custom_${suffix}`,
        label: `Custom Plan ${suffix}`,
        description: '',
        accessMode: 'paid',
        priceInr: 499,
        billingCycle: 'yearly',
        validityDays: 365,
        allowSelfSignup: false,
        maxProfiles: 1,
      },
    ]);
  };

  const removePricingRule = (index: number) => {
    if (pricingRules.length <= 1) {
      toast.error('At least one pricing rule is required');
      return;
    }
    setPricingRules((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteName: siteName.trim(),
          defaultQrLogoPath,
          pricingRules: pricingRules.map((r) => ({
            ...r,
            key: r.key.toLowerCase().trim(),
            priceInr: Number(r.priceInr) || 0,
            maxProfiles: Math.max(1, Number(r.maxProfiles) || 1),
            validityDays: r.validityDays ? Number(r.validityDays) : null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');

      if (data.settings?.pricingRules) {
        setPricingRules(data.settings.pricingRules);
      }
      toast.success('Settings & pricing rules saved successfully!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error saving settings';
      toast.error(msg);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRegenerateAllQr = async () => {
    setRegeneratingQr(true);
    try {
      const res = await fetch('/api/admin/qr/regenerate-all', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'QR regeneration failed');
      toast.success(
        `Regenerated ${data.updatedCount} QR code(s) for ${data.baseUrl}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to regenerate QR codes';
      toast.error(msg);
    } finally {
      setRegeneratingQr(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change-password',
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');

      toast.success('Admin password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error changing password';
      toast.error(msg);
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-slate-500">Loading settings...</p>
      </div>
    );
  }

  const configuredBaseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || 'https://high-profile.f2fintech.com';

  return (
    <div className="max-w-4xl space-y-8 animate-in fade-in duration-150">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Settings, Domain &amp; Pricing Rules
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure platform branding, user-type free/paid pricing rules, domain QR migration, and admin credentials.
        </p>
      </div>

      {/* General Settings & Pricing Configuration */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs space-y-8"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <HugeiconsIcon icon={Settings01Icon} size={20} color="#6366f1" />
            <h2 className="text-base font-semibold text-slate-900">Global Preferences</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Platform Name
            </label>
            <input
              type="text"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Global Default QR Logo
            </label>
            <p className="text-xs text-slate-500 mb-3">
              Appears automatically in the center of QR codes for all profiles without a custom logo.
            </p>

            {defaultQrLogoPath ? (
              <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={defaultQrLogoPath}
                  alt="Default QR logo"
                  className="w-16 h-16 rounded-xl object-contain bg-white p-1.5 border border-slate-200 shadow-xs"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900">Global Logo Active</p>
                  <p className="text-[11px] text-slate-500 truncate">{defaultQrLogoPath}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRemoveLogoModal(true)}
                  className="p-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                  title="Remove Logo"
                >
                  <HugeiconsIcon icon={Delete01Icon} size={18} />
                </button>
              </div>
            ) : (
              <div className="relative">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  disabled={uploadingLogo}
                  className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                />
                <div className="flex flex-col items-center justify-center p-6 border border-dashed border-slate-300 rounded-2xl bg-slate-50/70 hover:bg-slate-100/70 transition text-center cursor-pointer">
                  <HugeiconsIcon icon={Upload01Icon} size={24} color="#6366f1" />
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    {uploadingLogo ? 'Uploading logo...' : 'Click to upload default QR logo'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    PNG, JPG, or WEBP (Square aspect ratio recommended, max 2MB)
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* User-Type Pricing & Access Rules */}
        <div className="pt-6 border-t border-slate-100 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                User-Type Pricing &amp; Access Rules
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Control which user types are Free vs Paid (Razorpay), pricing in INR, validity, and whether users can self-register.
              </p>
            </div>
            <button
              type="button"
              onClick={addPricingRule}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer self-start"
            >
              <HugeiconsIcon icon={Add01Icon} size={14} />
              <span>Add User Type</span>
            </button>
          </div>

          <div className="space-y-4">
            {pricingRules.map((rule, index) => (
              <div
                key={`${rule.key}-${index}`}
                className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-mono">
                      {rule.key}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">{rule.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removePricingRule(index)}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-2 py-1 rounded-lg hover:bg-rose-50 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Key (slug)
                    </label>
                    <input
                      type="text"
                      required
                      value={rule.key}
                      onChange={(e) =>
                        updateRule(index, {
                          key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Display Label
                    </label>
                    <input
                      type="text"
                      required
                      value={rule.label}
                      onChange={(e) => updateRule(index, { label: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Access Mode
                    </label>
                    <select
                      value={rule.accessMode}
                      onChange={(e) =>
                        updateRule(index, {
                          accessMode: e.target.value as PricingAccessMode,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="free">Free</option>
                      <option value="paid">Paid (Razorpay)</option>
                      <option value="disabled">Disabled</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Price (INR ₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={rule.accessMode === 'free'}
                      value={rule.accessMode === 'free' ? 0 : rule.priceInr}
                      onChange={(e) =>
                        updateRule(index, { priceInr: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Billing Cycle
                    </label>
                    <select
                      value={rule.billingCycle}
                      onChange={(e) =>
                        updateRule(index, {
                          billingCycle: e.target.value as BillingCycle,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="one_time">One-Time</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Validity Days (blank = lifetime)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={rule.validityDays ?? ''}
                      placeholder="Lifetime"
                      onChange={(e) =>
                        updateRule(index, {
                          validityDays: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Max Profiles / User
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={rule.maxProfiles}
                      onChange={(e) =>
                        updateRule(index, {
                          maxProfiles: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Description (shown on landing / pricing)
                    </label>
                    <input
                      type="text"
                      value={rule.description || ''}
                      onChange={(e) => updateRule(index, { description: e.target.value })}
                      placeholder="Short plan description..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <label className="flex items-center gap-2 pt-4 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rule.allowSelfSignup}
                      onChange={(e) =>
                        updateRule(index, { allowSelfSignup: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-xs font-semibold text-slate-700">
                      Allow Self-Signup (/register)
                    </span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white text-xs font-semibold transition flex items-center gap-2 cursor-pointer shadow-sm shadow-indigo-600/20 active:scale-95"
          >
            {savingSettings && (
              <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            <span>Save Settings &amp; Pricing</span>
          </button>
        </div>
      </form>

      {/* Domain Migration & Bulk QR Regeneration */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Domain &amp; QR Code Migration
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Current configured public base URL:{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 text-indigo-700 font-mono font-semibold">
              {configuredBaseUrl}
            </code>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            After changing <code>NEXT_PUBLIC_BASE_URL</code> to <code>https://high-profile.f2fintech.com</code>, click Regenerate All QR Codes so older cards point to the new domain.
          </p>
        </div>
        <button
          type="button"
          disabled={regeneratingQr}
          onClick={handleRegenerateAllQr}
          className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
        >
          <HugeiconsIcon
            icon={RefreshIcon}
            size={15}
            className={regeneratingQr ? 'animate-spin' : ''}
          />
          <span>{regeneratingQr ? 'Regenerating...' : 'Regenerate All QR Codes'}</span>
        </button>
      </div>

      {/* Security & Password Change */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6"
      >
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <HugeiconsIcon icon={LogOut01Icon} size={20} color="#6366f1" />
          <h2 className="text-base font-semibold text-slate-900">Security &amp; Admin Password</h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Current Password
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={changingPassword}
            className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition flex items-center gap-2 cursor-pointer active:scale-95 shadow-xs"
          >
            {changingPassword && (
              <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            <span>Update Password</span>
          </button>
        </div>
      </form>

      <ConfirmModal
        isOpen={showRemoveLogoModal}
        title="Remove Global Default QR Logo?"
        message="Are you sure you want to remove the global default QR logo? All newly generated QR codes without tenant logos will use standard plain styling."
        confirmLabel="Yes, Remove Logo"
        cancelLabel="Cancel"
        isDestructive={true}
        onConfirm={handleConfirmRemoveLogo}
        onCancel={() => setShowRemoveLogoModal(false)}
      />
    </div>
  );
}
