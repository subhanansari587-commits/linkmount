'use client';

import React, { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Delete01Icon } from '@/lib/icons';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ConfirmModal';
import type { IPricingRule } from '@/models/Settings';
import type { AccessOverride } from '@/models/User';

interface UserRow {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  userType: string;
  accessOverride: AccessOverride;
  createdBy: 'self' | 'admin';
  isActive: boolean;
  notes?: string;
  profileCount: number;
  createdAt: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [rules, setRules] = useState<IPricingRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterSource, setFilterSource] = useState<'all' | 'admin' | 'self'>('all');

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formUserType, setFormUserType] = useState('doctor');
  const [formOverride, setFormOverride] = useState<AccessOverride>('free');
  const [formNotes, setFormNotes] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [usersRes, settingsRes] = await Promise.all([
          fetch('/api/admin/users'),
          fetch('/api/admin/settings'),
        ]);
        const usersData = await usersRes.json();
        const settingsData = await settingsRes.json();

        if (!usersRes.ok) throw new Error(usersData.error || 'Failed to load users');
        if (!active) return;
        setUsers(usersData.users || []);
        if (settingsRes.ok && settingsData.pricingRules) {
          setRules(settingsData.pricingRules);
        }
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Error loading users';
        toast.error(msg);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName.trim(),
          email: formEmail.trim(),
          phone: formPhone.trim(),
          password: formPassword,
          userType: formUserType,
          accessOverride: formOverride,
          notes: formNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create user');

      setUsers((prev) => [data.user, ...prev]);
      toast.success('Free/Customer user created successfully!');
      setShowCreateModal(false);
      setFormName('');
      setFormEmail('');
      setFormPhone('');
      setFormPassword('');
      setFormNotes('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error creating user';
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateUser = async (
    id: string,
    patch: Partial<Pick<UserRow, 'userType' | 'accessOverride' | 'isActive'>>
  ) => {
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');

      setUsers((prev) => prev.map((u) => (u._id === id ? { ...u, ...patch } : u)));
      toast.success('User updated');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update user';
      toast.error(msg);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');

      setUsers((prev) => prev.filter((u) => u._id !== deleteTarget._id));
      toast.success('User deleted');
      setDeleteTarget(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete user';
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (filterSource !== 'all' && u.createdBy !== filterSource) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        u.userType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Users &amp; Free Customer Accounts
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Add free accounts (such as Doctor or F2 Fintech Customer profiles) and manage external self-registered users.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-sm shadow-indigo-600/20 transition cursor-pointer self-start sm:self-auto"
        >
          <HugeiconsIcon icon={Add01Icon} size={18} color="currentColor" strokeWidth={2} />
          <span>Add Free User / Customer</span>
        </button>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-4 items-center justify-between">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, phone, or user type..."
          className="w-full sm:w-80 px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none"
        />

        <div className="flex gap-2 self-start sm:self-auto">
          {(
            [
              { key: 'all', label: 'All Users' },
              { key: 'admin', label: 'Admin Added' },
              { key: 'self', label: 'Self Registered' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterSource(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                filterSource === f.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      {loading ? (
        <div className="py-16 text-center">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-slate-500">Loading users...</p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="py-14 text-center bg-white border border-dashed border-slate-200 rounded-3xl">
          <p className="text-sm font-semibold text-slate-800">No users found</p>
          <p className="mt-1 text-xs text-slate-500">
            Click &quot;Add Free User / Customer&quot; to create a Doctor or F2 Fintech Customer account.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-3xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-4 py-3.5">Source</th>
                  <th className="px-4 py-3.5">User Type</th>
                  <th className="px-4 py-3.5">Billing Override</th>
                  <th className="px-4 py-3.5">Profiles</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user) => (
                  <tr key={user._id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-4">
                      <div className="font-bold text-slate-900">{user.name}</div>
                      <div className="text-slate-500">{user.email}</div>
                      {user.phone && <div className="text-[11px] text-slate-400">{user.phone}</div>}
                      {user.notes && (
                        <div className="mt-1 text-[11px] text-indigo-600 font-medium">
                          {user.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          user.createdBy === 'admin'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {user.createdBy === 'admin' ? 'Admin Added' : 'Self Signup'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <select
                        value={user.userType}
                        onChange={(e) =>
                          handleUpdateUser(user._id, { userType: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
                      >
                        {rules.map((r) => (
                          <option key={r.key} value={r.key}>
                            {r.label}
                          </option>
                        ))}
                        {!rules.some((r) => r.key === user.userType) && (
                          <option value={user.userType}>{user.userType}</option>
                        )}
                      </select>
                    </td>
                    <td className="px-4 py-4">
                      <select
                        value={user.accessOverride}
                        onChange={(e) =>
                          handleUpdateUser(user._id, {
                            accessOverride: e.target.value as AccessOverride,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
                      >
                        <option value="default">Rule Default</option>
                        <option value="free">Force Free</option>
                        <option value="paid">Force Paid</option>
                      </select>
                    </td>
                    <td className="px-4 py-4 font-bold text-slate-900">
                      {user.profileCount}
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateUser(user._id, { isActive: !user.isActive })
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                          user.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-600 border-rose-200'
                        }`}
                      >
                        {user.isActive ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(user)}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                        title="Delete User"
                      >
                        <HugeiconsIcon icon={Delete01Icon} size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Free User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Add Free User / Customer
                </h2>
                <p className="text-xs text-slate-500">
                  Create login credentials for a Doctor or F2 Fintech Customer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Dr. Meera Verma"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                  Login Email
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="doctor@clinic.com"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                  Password (optional — users can log in via Email OTP)
                </label>
                <input
                  type="text"
                  minLength={6}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Leave blank for Email OTP login only"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    User Type
                  </label>
                  <select
                    value={formUserType}
                    onChange={(e) => setFormUserType(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  >
                    {rules.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label} ({r.accessMode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    Access Override
                  </label>
                  <select
                    value={formOverride}
                    onChange={(e) => setFormOverride(e.target.value as AccessOverride)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="free">Force Free</option>
                    <option value="default">Follow User Type Rule</option>
                    <option value="paid">Force Paid</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                  Internal Note (optional)
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="e.g., Apollo Clinic Partner / Customer ID #1042"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white text-xs font-semibold cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete User Account?"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.email})? Their profile pages will remain in the system unlinked unless deleted separately.`}
        confirmLabel="Yes, Delete User"
        cancelLabel="Cancel"
        isDestructive={true}
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
