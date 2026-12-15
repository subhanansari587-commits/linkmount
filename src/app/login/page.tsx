'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import EmailOtpAuthForm from '@/components/EmailOtpAuthForm';

function LoginContent() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const safeNextUrl =
    nextParam && nextParam.startsWith('/dashboard') ? nextParam : '/dashboard';

  return <EmailOtpAuthForm mode="login" nextUrl={safeNextUrl} />;
}

export default function UserLoginPage() {
  return (
    <main className="min-h-screen w-full flex items-center justify-center p-6 bg-slate-50 relative overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-100/70 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-violet-100/70 rounded-full blur-3xl pointer-events-none" />

      <Suspense
        fallback={
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-10 text-center text-slate-500 text-sm shadow-lg">
            Loading sign in...
          </div>
        }
      >
        <LoginContent />
      </Suspense>
    </main>
  );
}
