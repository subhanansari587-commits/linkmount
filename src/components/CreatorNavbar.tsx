'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link01Icon, LogOut01Icon, Add01Icon } from '@/lib/icons';
import { toast } from 'sonner';

interface CreatorNavbarProps {
  userName?: string;
  userEmail?: string;
  planLabel?: string;
  isFreeAccess?: boolean;
  siteName?: string;
  canCreateMore?: boolean;
}

export default function CreatorNavbar({
  userName = 'Creator',
  userEmail = '',
  planLabel = 'External User',
  isFreeAccess = false,
  siteName = 'High Profile Cards',
  canCreateMore = true,
}: CreatorNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error('Logout failed');
      toast.success('Signed out');
      router.push('/login');
      router.refresh();
    } catch {
      toast.error('Failed to sign out');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform">
              <HugeiconsIcon icon={Link01Icon} size={20} color="#ffffff" strokeWidth={2} />
            </div>
            <div>
              <span className="font-bold text-slate-900 text-base tracking-tight">{siteName}</span>
              <span
                className={`ml-2 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md border ${
                  isFreeAccess
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                }`}
              >
                {planLabel}
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/dashboard"
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                pathname === '/dashboard'
                  ? 'bg-slate-100 text-slate-900 font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              My Profiles
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {canCreateMore && (
            <Link
              href="/dashboard/profiles/new"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm shadow-indigo-600/20 transition active:scale-95"
            >
              <HugeiconsIcon icon={Add01Icon} size={16} color="currentColor" strokeWidth={2} />
              <span>Create Profile</span>
            </Link>
          )}

          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-[11px] font-medium text-slate-700">
            <span className="font-semibold text-slate-900">{userName}</span>
            {userEmail && <span className="text-slate-400">({userEmail})</span>}
          </div>

          <button
            type="button"
            disabled={isLoggingOut}
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200/80 hover:border-rose-200 text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <HugeiconsIcon
              icon={LogOut01Icon}
              size={16}
              className={isLoggingOut ? 'animate-spin' : ''}
            />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <nav className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center justify-between gap-2">
        <Link
          href="/dashboard"
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
            pathname === '/dashboard'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          My Profiles
        </Link>
        {canCreateMore && (
          <Link
            href="/dashboard/profiles/new"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
          >
            <HugeiconsIcon icon={Add01Icon} size={14} color="currentColor" strokeWidth={2} />
            <span>Create Profile</span>
          </Link>
        )}
      </nav>
    </header>
  );
}
