'use client';

import React from 'react';
import EmailOtpAuthForm from '@/components/EmailOtpAuthForm';

export default function UserRegisterPage() {
  return (
    <main className="min-h-screen w-full flex items-center justify-center p-6 bg-slate-50 relative overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-100/70 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-violet-100/70 rounded-full blur-3xl pointer-events-none" />

      <EmailOtpAuthForm mode="register" nextUrl="/dashboard" />
    </main>
  );
}
