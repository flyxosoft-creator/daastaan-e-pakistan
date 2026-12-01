'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetToken = searchParams?.get('token');

  // Request reset state
  const [email, setEmail] = useState('');
  const [requestSent, setRequestSent] = useState(false);

  // Reset password state (when ?token= is present)
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const hasMinLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasDigit = /[0-9]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (apiUrl) {
        await fetch(`${apiUrl}/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        }).catch(() => null);
      } else {
        await new Promise((r) => setTimeout(r, 500));
      }
      setRequestSent(true);
      toast.success('Password reset instructions sent if an account exists.');
    } catch {
      setError('Unable to send reset request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasMinLen || !hasUpper || !hasDigit) {
      setError('Please meet all password strength requirements.');
      return;
    }
    if (!passwordsMatch) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (apiUrl && resetToken) {
        const res = await fetch(`${apiUrl}/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, newPassword }),
        });
        if (!res.ok) {
          throw new Error('Invalid or expired reset link.');
        }
      } else {
        await new Promise((r) => setTimeout(r, 500));
      }

      setResetComplete(true);
      toast.success('Your password has been updated.');
      setTimeout(() => router.push('/login'), 1800);
    } catch (err: any) {
      setError(err?.message || 'Could not reset password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6ED] bg-tech-grid relative flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="ambient-glow absolute inset-0 pointer-events-none" />

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md space-y-3">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123C2D] hover:text-[#B99550] transition mx-auto"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </Link>

        <div className="flex flex-col items-center">
          <Link href="/">
            <img
              src="/images/logos/Daastaan-e-Pakistan_Horizontal-Logo.png"
              alt="Daastaan-e-Pakistan — Official Logo"
              className="h-14 sm:h-16 w-auto object-contain mx-auto"
            />
          </Link>
          <h2 className="mt-3 text-center font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#123C2D]">
            {resetToken ? 'Choose a New Password' : 'Reset Your Password'}
          </h2>
          <p className="mt-1 text-center text-xs text-gray-600 max-w-xs">
            {resetToken
              ? 'Enter a strong password to secure your Daastaan-e-Pakistan account.'
              : 'Enter the email associated with your account and we will send recovery instructions.'}
          </p>
        </div>
      </div>

      <div className="relative z-10 mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl sm:rounded-2xl sm:px-10 border border-[#B99550]/30 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {resetToken ? (
            resetComplete ? (
              <div className="text-center space-y-4 py-4">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-lg font-bold text-[#123C2D]">
                  Password Updated
                </h3>
                <p className="text-xs text-gray-600">
                  Your password has been securely changed. Redirecting you to sign in...
                </p>
                <Link
                  href="/login"
                  className="inline-block px-5 py-2.5 rounded-xl bg-[#123C2D] text-white text-xs font-bold"
                >
                  Continue to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                    New Password
                  </label>
                  <div className="mt-1 relative rounded-xl shadow-xs">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="block w-full pl-10 pr-10 py-2.5 text-xs border border-gray-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#B99550] focus:border-[#B99550] bg-gray-50/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-1 text-[10px]">
                    <span className={`flex items-center gap-1 ${hasMinLen ? 'text-emerald-700 font-semibold' : 'text-gray-400'}`}>
                      <Check className="w-3 h-3" /> 8+ chars
                    </span>
                    <span className={`flex items-center gap-1 ${hasUpper ? 'text-emerald-700 font-semibold' : 'text-gray-400'}`}>
                      <Check className="w-3 h-3" /> 1 Uppercase
                    </span>
                    <span className={`flex items-center gap-1 ${hasDigit ? 'text-emerald-700 font-semibold' : 'text-gray-400'}`}>
                      <Check className="w-3 h-3" /> 1 Number
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                    Confirm New Password
                  </label>
                  <div className="mt-1 relative rounded-xl shadow-xs">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="block w-full pl-10 pr-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#B99550] focus:border-[#B99550] bg-gray-50/50"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-[#123C2D] hover:bg-[#1a5540] text-[#F7F3E9] font-bold text-sm shadow-md transition disabled:opacity-50"
                >
                  {loading ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            )
          ) : requestSent ? (
            <div className="text-center space-y-4 py-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-bold text-[#123C2D]">
                Check Your Inbox
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                If an account exists for <strong className="text-[#123C2D]">{email}</strong>, we have sent a password recovery link valid for 60 minutes.
              </p>
              <div className="pt-2 flex flex-col gap-2">
                <Link
                  href="/login"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#123C2D] text-[#F7F3E9] text-xs font-bold text-center hover:bg-[#1a5540] transition"
                >
                  Return to Sign In
                </Link>
                <button
                  type="button"
                  onClick={() => setRequestSent(false)}
                  className="text-xs font-semibold text-gray-500 hover:text-[#123C2D]"
                >
                  Try another email address
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Registered Email Address
                </label>
                <div className="mt-1 relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="block w-full pl-10 pr-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#B99550] focus:border-[#B99550] bg-gray-50/50"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-[#123C2D] hover:bg-[#1a5540] text-[#F7F3E9] font-bold text-sm shadow-md transition disabled:opacity-50"
              >
                {loading ? 'Sending Reset Link...' : 'Send Recovery Link'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF6ED]" />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
