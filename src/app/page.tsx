import React from 'react';
import Link from 'next/link';
import connectDB from '@/lib/db';
import { getOrCreateSettings } from '@/lib/pricing';
import { getUserServerSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function RootHomePage() {
  let siteName = 'High Profile Cards';
  let rules: Array<{
    key: string;
    label: string;
    description?: string;
    accessMode: 'free' | 'paid' | 'disabled';
    priceInr: number;
    billingCycle: string;
    allowSelfSignup: boolean;
    maxProfiles: number;
  }> = [];

  try {
    await connectDB();
    const settings = await getOrCreateSettings();
    siteName = settings.siteName || 'High Profile Cards';
    rules = (settings.pricingRules || []).filter((r) => r.accessMode !== 'disabled');
  } catch {
    // Fallback if DB is unavailable during static inspection
  }

  const userSession = await getUserServerSession();

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[420px] bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[420px] h-[420px] bg-violet-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* Top Navigation */}
      <header className="relative z-10 border-b border-white/10 bg-slate-950/70 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center font-extrabold text-sm shadow-lg shadow-indigo-500/30">
              F2
            </div>
            <div>
              <span className="font-bold text-base tracking-tight">{siteName}</span>
              <span className="ml-2 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-white/10 text-indigo-300 border border-white/10">
                by F2 Fintech
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {userSession ? (
              <Link
                href="/dashboard"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-semibold transition shadow-md shadow-indigo-600/30"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs sm:text-sm font-semibold border border-white/15 transition"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-semibold transition shadow-md shadow-indigo-600/30"
                >
                  Create Profile
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 max-w-6xl mx-auto w-full px-5 sm:px-8 py-14 sm:py-20">
        <div className="max-w-3xl mx-auto text-center">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
            high-profile.f2fintech.com
          </span>
          <h1 className="mt-5 text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Smart Digital Business Cards &amp; Company Profiles
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl mx-auto">
            Create your personalized profile card with instant vCard contact save, company profile showcase,
            UPI/bank details, branded QR codes, and real-time visitor analytics &amp; lead capture.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={userSession ? '/dashboard' : '/register'}
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition active:scale-95"
            >
              {userSession ? 'Go to My Dashboard' : 'Get Started Now'}
            </Link>
            <Link
              href="/login"
              className="px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold border border-white/15 transition"
            >
              Creator Login
            </Link>
          </div>
        </div>

        {/* Highlights Grid */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: 'Company Profile',
              desc: 'Showcase your company bio, office address, nature of business, and payment details.',
            },
            {
              title: 'Self-Service Editor',
              desc: 'Customize links, gallery, avatar, and themes anytime with live mobile & desktop preview.',
            },
            {
              title: 'Branded QR Code',
              desc: 'Download high-resolution 1024px QR codes linked directly to your profile URL.',
            },
            {
              title: 'Analytics & Leads',
              desc: 'Track profile views, button clicks, and export visitor contact submissions.',
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm"
            >
              <h3 className="text-sm font-bold text-white">{feature.title}</h3>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </div>

        {/* Access & Pricing Tiers */}
        {rules.length > 0 && (
          <section className="mt-16">
            <div className="text-center mb-8">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Plans &amp; Access</h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-400">
                Complimentary access for F2 Fintech customers &amp; doctors; instant online activation for external professionals.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {rules.map((rule) => {
                const isFree = rule.accessMode === 'free' || rule.priceInr <= 0;
                return (
                  <div
                    key={rule.key}
                    className={`p-6 rounded-3xl border flex flex-col justify-between ${
                      rule.allowSelfSignup
                        ? 'bg-indigo-950/50 border-indigo-400/40 shadow-xl shadow-indigo-950/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-white">{rule.label}</h3>
                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            isFree
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                              : 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
                          }`}
                        >
                          {isFree ? 'Free' : 'Paid'}
                        </span>
                      </div>

                      <div className="mt-4 flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold">
                          {isFree ? '₹0' : `₹${rule.priceInr}`}
                        </span>
                        {!isFree && (
                          <span className="text-xs text-slate-400">
                            / {rule.billingCycle.replace('_', ' ')}
                          </span>
                        )}
                      </div>

                      {rule.description && (
                        <p className="mt-3 text-xs text-slate-300 leading-relaxed">
                          {rule.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-6 pt-4 border-t border-white/10">
                      {rule.allowSelfSignup ? (
                        <Link
                          href="/register"
                          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center transition"
                        >
                          Create Profile Now
                        </Link>
                      ) : (
                        <Link
                          href="/login"
                          className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold flex items-center justify-center transition border border-white/10"
                        >
                          Provided by F2 Fintech Admin
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-6 text-center text-xs text-slate-400">
        Powered by <span className="text-white font-semibold">F2 Fintech</span>
      </footer>
    </div>
  );
}
