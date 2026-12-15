'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface RazorpayPayButtonProps {
  tenantId: string;
  priceInr: number;
  profileName: string;
  onSuccess?: () => void;
  className?: string;
  label?: string;
}

export default function RazorpayPayButton({
  tenantId,
  priceInr,
  profileName,
  onSuccess,
  className = '',
  label,
}: RazorpayPayButtonProps) {
  const [loading, setLoading] = useState(false);

  const handlePay = async () => {
    setLoading(true);
    try {
      const orderRes = await fetch('/api/user/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Could not initiate payment');
      }

      if (orderData.freeActivated) {
        toast.success('Profile activated for free!');
        onSuccess?.();
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Failed to load Razorpay Checkout. Check your internet connection.');
      }

      if (!orderData.keyId) {
        throw new Error('Razorpay public key is not configured.');
      }

      const razorpay = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'F2 Fintech — High Profile Cards',
        description: `${orderData.planLabel || 'Profile Activation'} (${profileName})`,
        order_id: orderData.orderId,
        prefill: orderData.prefill || {},
        theme: { color: '#4f46e5' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/user/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                tenantId,
                ...response,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || 'Payment verification failed');
            }
            toast.success('Payment verified! Your High Profile Card is now live.');
            onSuccess?.();
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Verification failed';
            toast.error(msg);
          }
        },
      });

      razorpay.open();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment error';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handlePay}
      className={
        className ||
        'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white text-xs font-bold shadow-sm shadow-indigo-600/20 transition cursor-pointer'
      }
    >
      {loading && (
        <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      )}
      <span>{label || `Pay ₹${priceInr} & Activate`}</span>
    </button>
  );
}
