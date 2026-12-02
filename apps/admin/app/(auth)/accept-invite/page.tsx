'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, User, Shield, AlertCircle } from 'lucide-react';

function AcceptInviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params?.get('token') || '';

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Missing staff invitation token in URL.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/staff?action=accept-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, name, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || json?.error || 'Could not accept invitation');
      }
      router.push('/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Invite activation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white py-8 px-6 shadow-2xl sm:rounded-2xl sm:px-10 border border-[#B99550]/30 space-y-5">
      <div className="flex items-center gap-2 text-[#123C2D]">
        <Shield className="w-5 h-5 text-[#B99550]" />
        <h1 className="font-serif text-xl font-bold">Activate Staff Account</h1>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
            Full Name
          </label>
          <div className="relative">
            <input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Staff Full Name"
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl"
            />
            <User className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
            Set Password (min 8 chars)
          </label>
          <div className="relative">
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl"
            />
            <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-sm font-bold cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Activating Account...' : 'Create Staff Account & Enter Console'}
        </button>
      </form>
    </div>
  );
}

export default function AdminAcceptInvitePage() {
  return (
    <div className="min-h-screen bg-[#123C2D] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Suspense fallback={<div className="text-center text-white text-xs">Loading invite...</div>}>
          <AcceptInviteForm />
        </Suspense>
      </div>
    </div>
  );
}
