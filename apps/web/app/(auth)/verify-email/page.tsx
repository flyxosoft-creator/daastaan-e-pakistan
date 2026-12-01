'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, MailCheck, AlertCircle } from 'lucide-react';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams?.get('token');

  const [status, setStatus] = useState<'verifying' | 'verified' | 'error' | 'idle'>(
    token ? 'verifying' : 'idle',
  );
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;

    const verify = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL;
        if (apiUrl) {
          const res = await fetch(`${apiUrl}/auth/verify-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
          });
          if (!res.ok) {
            throw new Error('Verification link is invalid or has expired.');
          }
        } else {
          await new Promise((r) => setTimeout(r, 600));
        }
        setStatus('verified');
      } catch (err: any) {
        setStatus('error');
        setMessage(err?.message || 'Unable to verify your email address.');
      }
    };

    verify();
  }, [token]);

  return (
    <div className="min-h-screen bg-[#FAF6ED] bg-tech-grid relative flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="ambient-glow absolute inset-0 pointer-events-none" />

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md space-y-3 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123C2D] hover:text-[#B99550] transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        <img
          src="/images/logos/Daastaan-e-Pakistan_Horizontal-Logo.png"
          alt="Daastaan-e-Pakistan"
          className="h-14 w-auto object-contain mx-auto"
        />
      </div>

      <div className="relative z-10 mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl sm:rounded-2xl sm:px-10 border border-[#B99550]/30 text-center space-y-4">
          {status === 'verifying' && (
            <>
              <div className="w-10 h-10 border-2 border-[#123C2D] border-t-transparent rounded-full animate-spin mx-auto" />
              <h2 className="font-serif text-xl font-bold text-[#123C2D]">
                Verifying Your Email...
              </h2>
              <p className="text-xs text-gray-500">
                Confirming your Daastaan-e-Pakistan traveller verification token.
              </p>
            </>
          )}

          {status === 'verified' && (
            <>
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#123C2D]">
                Email Verified
              </h2>
              <p className="text-xs text-gray-600">
                Your email address is confirmed. You now have full access to bookings, vouchers, and Universal Safety tools.
              </p>
              <Link
                href="/dashboard"
                className="inline-block w-full py-3 px-4 rounded-xl bg-[#123C2D] hover:bg-[#1a5540] text-[#F7F3E9] text-xs font-bold transition"
              >
                Open Traveller Portal
              </Link>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-xl font-bold text-[#123C2D]">
                Verification Failed
              </h2>
              <p className="text-xs text-rose-700">{message}</p>
              <Link
                href="/login"
                className="inline-block w-full py-3 px-4 rounded-xl bg-[#123C2D] text-[#F7F3E9] text-xs font-bold"
              >
                Return to Sign In
              </Link>
            </>
          )}

          {status === 'idle' && (
            <>
              <div className="w-12 h-12 rounded-full bg-[#FAF6ED] text-[#B99550] flex items-center justify-center mx-auto border border-[#B99550]/30">
                <MailCheck className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-xl font-bold text-[#123C2D]">
                Verify Your Email Address
              </h2>
              <p className="text-xs text-gray-600 leading-relaxed">
                Open the verification link sent to your inbox, or continue with Google for instant verified access.
              </p>
              <Link
                href="/login"
                className="inline-block w-full py-3 px-4 rounded-xl bg-[#123C2D] text-[#F7F3E9] text-xs font-bold"
              >
                Go to Sign In
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF6ED]" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
