'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link01Icon, Mail01Icon } from '@/lib/icons';
import { toast } from 'sonner';

interface PublicRule {
  key: string;
  label: string;
  description?: string;
  accessMode: 'free' | 'paid' | 'disabled';
  priceInr: number;
  billingCycle: 'one_time' | 'monthly' | 'yearly';
  allowSelfSignup: boolean;
}

interface EmailOtpAuthFormProps {
  mode: 'login' | 'register';
  nextUrl?: string;
}

export default function EmailOtpAuthForm({
  mode,
  nextUrl = '/dashboard',
}: EmailOtpAuthFormProps) {
  const router = useRouter();

  const [authMethod, setAuthMethod] = useState<'otp' | 'password'>('otp');
  const [step, setStep] = useState<'input' | 'verify'>('input');

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [userType, setUserType] = useState('external');

  const [isExistingUser, setIsExistingUser] = useState(true);
  const [cooldown, setCooldown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selfRules, setSelfRules] = useState<PublicRule[]>([]);

  useEffect(() => {
    if (mode !== 'register') return;
    fetch('/api/public/pricing')
      .then((res) => res.json())
      .then((data) => {
        const rules: PublicRule[] = (data.pricingRules || []).filter(
          (r: PublicRule) => r.allowSelfSignup && r.accessMode !== 'disabled'
        );
        setSelfRules(rules);
        if (rules.length > 0) {
          setUserType(rules[0].key);
        }
      })
      .catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const selectedRule = selfRules.find((r) => r.key === userType) || selfRules[0];

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Failed to send OTP';
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      setIsExistingUser(Boolean(data.isExistingUser));
      setCooldown(data.cooldownSeconds || 45);
      setStep('verify');
      toast.success(
        data.devFallback
          ? 'OTP generated! Check server console (SMTP not configured in dev).'
          : `6-digit verification code sent to ${email.trim()}`
      );
    } catch {
      setErrorMessage('Network error while sending OTP.');
      toast.error('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          name: name.trim(),
          phone: phone.trim(),
          userType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'OTP verification failed';
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      if (data.linkedExistingProfiles > 0) {
        toast.success(
          `Verified! ${data.linkedExistingProfiles} existing profile(s) linked to your account.`
        );
      } else {
        toast.success('Email verified! Welcome to High Profile Cards.');
      }

      router.push(nextUrl);
      router.refresh();
    } catch {
      setErrorMessage('Network error while verifying OTP.');
      toast.error('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Invalid credentials';
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      toast.success('Welcome back!');
      router.push(nextUrl);
      router.refresh();
    } catch {
      setErrorMessage('Network error during sign in.');
      toast.error('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-3xl p-8 sm:p-10 shadow-xl shadow-slate-200/50 relative z-10">
      <div className="text-center mb-6">
        <Link
          href="/"
          className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 mx-auto flex items-center justify-center text-white shadow-lg shadow-indigo-600/25 mb-4 hover:scale-105 transition-transform"
        >
          <HugeiconsIcon icon={Link01Icon} size={28} color="#ffffff" strokeWidth={2} />
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {mode === 'register' ? 'Create Your Account' : 'Sign In with Email OTP'}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          {mode === 'register'
            ? 'Verify your email with a 6-digit OTP — no password required.'
            : 'Enter your email to get a 6-digit OTP. Existing profiles with your email link automatically.'}
        </p>
      </div>

      {mode === 'register' && selectedRule && (
        <div className="mb-5 p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-indigo-950">{selectedRule.label}</p>
            <p className="text-[11px] text-indigo-700 truncate">
              {selectedRule.accessMode === 'free' || selectedRule.priceInr <= 0
                ? 'Free activation'
                : `₹${selectedRule.priceInr} (${selectedRule.billingCycle.replace('_', ' ')}) via Razorpay`}
            </p>
          </div>
          <span className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-indigo-700 border border-indigo-200">
            {selectedRule.accessMode === 'free' || selectedRule.priceInr <= 0
              ? 'FREE'
              : `₹${selectedRule.priceInr}`}
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs text-center font-medium">
          {errorMessage}
        </div>
      )}

      {authMethod === 'password' && mode === 'login' ? (
        <form onSubmit={handlePasswordLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
              />
              <div className="absolute left-3 top-3 text-slate-400 pointer-events-none">
                <HugeiconsIcon icon={Mail01Icon} size={18} />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white font-semibold text-sm shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLoading && (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            <span>{isLoading ? 'Signing In...' : 'Sign In with Password'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMessage('');
              setAuthMethod('otp');
              setStep('input');
            }}
            className="w-full text-center text-xs font-semibold text-indigo-600 hover:text-indigo-700 pt-1 cursor-pointer"
          >
            Sign in with Email OTP instead
          </button>
        </form>
      ) : step === 'input' ? (
        <form onSubmit={handleSendOtp} className="space-y-4">
          {mode === 'register' && (
            <>
              {selfRules.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Account Plan
                  </label>
                  <select
                    value={userType}
                    onChange={(e) => setUserType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
                  >
                    {selfRules.map((rule) => (
                      <option key={rule.key} value={rule.key}>
                        {rule.label} —{' '}
                        {rule.accessMode === 'free' || rule.priceInr <= 0
                          ? 'Free'
                          : `₹${rule.priceInr}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Aarav Sharma"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Phone Number (optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                required
                autoFocus={mode === 'login'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
              />
              <div className="absolute left-3 top-3 text-slate-400 pointer-events-none">
                <HugeiconsIcon icon={Mail01Icon} size={18} />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white font-semibold text-sm shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLoading && (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            <span>{isLoading ? 'Sending OTP...' : 'Send Email OTP'}</span>
          </button>

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => {
                setErrorMessage('');
                setAuthMethod('password');
              }}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800 pt-1 cursor-pointer"
            >
              Sign in with password instead
            </button>
          )}
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 truncate">
              Code sent to <strong className="text-slate-900">{email}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep('input');
                setOtp('');
                setErrorMessage('');
              }}
              className="text-indigo-600 font-semibold hover:underline shrink-0 cursor-pointer"
            >
              Change
            </button>
          </div>

          {mode === 'login' && !isExistingUser && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Your Name (New Account)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              6-Digit Verification OTP
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-center text-xl font-mono font-bold tracking-[0.4em] placeholder-slate-300 focus:bg-white focus:border-indigo-500 focus:outline-none transition shadow-xs"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || otp.length !== 6}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white font-semibold text-sm shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLoading && (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            <span>
              {isLoading
                ? 'Verifying...'
                : mode === 'register'
                ? 'Verify OTP & Create Account'
                : 'Verify OTP & Continue'}
            </span>
          </button>

          <div className="text-center pt-1">
            {cooldown > 0 ? (
              <span className="text-xs text-slate-400">
                Resend OTP in {cooldown}s
              </span>
            ) : (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleSendOtp()}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                Resend Verification OTP
              </button>
            )}
          </div>
        </form>
      )}

      <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-2">
        {mode === 'login' ? (
          <p className="text-xs text-slate-500">
            New here?{' '}
            <Link href="/register" className="text-indigo-600 hover:text-indigo-700 font-semibold">
              Create your account via Email OTP
            </Link>
          </p>
        ) : (
          <p className="text-xs text-slate-500">
            Already verified?{' '}
            <Link href="/login" className="text-indigo-600 hover:text-indigo-700 font-semibold">
              Sign in with Email OTP
            </Link>
          </p>
        )}
        <p className="text-[11px] text-slate-400">
          Existing profile holders: verify the same email address used on your card to link &amp; manage it automatically.
        </p>
      </div>
    </div>
  );
}
