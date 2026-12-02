'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  UserPlus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface StaffItem {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  twoFaEnabled: boolean;
}

export default function AdminSettingsPage() {
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('OPS_ADMIN');
  const [inviteResultUrl, setInviteResultUrl] = useState<string | null>(null);

  const [twoFaSecret, setTwoFaSecret] = useState<string | null>(null);
  const [otpAuthUrl, setOtpAuthUrl] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/staff', { cache: 'no-store' });
      if (res.ok) {
        setStaff(await res.json());
      }
    } catch {
      // Non-SUPER_ADMIN accounts see read-only access cleanly
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setToast(null);
    const res = await fetch('/api/auth/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.message || json?.error || 'Invite failed');
      return;
    }
    setInviteEmail('');
    setInviteResultUrl(json.inviteUrl);
    setToast(`Invitation created & emailed to ${json.email}.`);
  };

  const handleSetup2fa = async () => {
    setError(null);
    setToast(null);
    const res = await fetch('/api/auth/2fa?action=setup', { method: 'POST' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.message || 'Unable to generate 2FA secret');
      return;
    }
    setTwoFaSecret(json.secret);
    setOtpAuthUrl(json.otpauthUrl);
  };

  const handleEnable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/auth/2fa?action=enable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: totpCode }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.message || 'Invalid 2FA verification code');
      return;
    }
    setTwoFaSecret(null);
    setOtpAuthUrl(null);
    setTotpCode('');
    setToast('TOTP 2FA enabled for your staff login.');
    await loadStaff();
  };

  return (
    <div className="space-y-6 max-w-5xl pb-12">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
          Platform Security, 2FA &amp; Staff RBAC
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Configure TOTP two-factor authentication and invite ops/content administrators
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {toast && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        {/* TOTP 2FA Card */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#123C2D]">
            <KeyRound className="w-5 h-5 text-[#B99550]" />
            <h2 className="font-serif text-lg font-bold">Two-Factor Authentication (TOTP)</h2>
          </div>
          <p className="text-gray-600">
            Protect staff console sessions using Google Authenticator or 1Password (RFC 6238).
          </p>

          {!twoFaSecret ? (
            <button
              type="button"
              onClick={handleSetup2fa}
              className="px-4 py-2 rounded-xl bg-[#123C2D] text-[#FAF6ED] font-bold cursor-pointer"
            >
              Generate 2FA Secret
            </button>
          ) : (
            <form onSubmit={handleEnable2fa} className="space-y-3 bg-gray-50 p-4 rounded-xl border">
              <div>
                <span className="font-bold text-gray-500 uppercase text-[10px] block">
                  Base32 Authenticator Key
                </span>
                <code className="font-mono font-bold text-[#123C2D] break-all">
                  {twoFaSecret}
                </code>
              </div>
              {otpAuthUrl && (
                <div className="text-[10px] text-gray-500 break-all">URI: {otpAuthUrl}</div>
              )}
              <div className="flex gap-2">
                <input
                  required
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit code"
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                >
                  Verify &amp; Enable
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Invite-Only Admin Signup Card */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#123C2D]">
            <UserPlus className="w-5 h-5 text-[#B99550]" />
            <h2 className="font-serif text-lg font-bold">Invite Staff Member (SUPER_ADMIN)</h2>
          </div>

          <form onSubmit={handleInvite} className="space-y-3">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="staff.member@daastaanpakistan.com"
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <div className="flex gap-2">
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2"
              >
                <option value="OPS_ADMIN">OPS_ADMIN</option>
                <option value="CONTENT_MANAGER">CONTENT_MANAGER</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#123C2D] text-[#FAF6ED] font-bold cursor-pointer"
              >
                Send Invite
              </button>
            </div>
          </form>

          {inviteResultUrl && (
            <div className="p-3 rounded-lg bg-[#FAF6ED] border border-[#E8DFD0] text-[11px] break-all">
              Invite Link: <span className="font-mono">{inviteResultUrl}</span>
            </div>
          )}
        </div>
      </div>

      {staff.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden text-xs">
          <div className="px-5 py-3.5 bg-gray-50 border-b border-gray-200 font-bold text-[#123C2D]">
            Active Admin Roster
          </div>
          <div className="divide-y divide-gray-100">
            {staff.map((m) => (
              <div key={m.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <span className="font-bold text-[#123C2D]">{m.name}</span>{' '}
                  <span className="text-gray-500">({m.email})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-gray-100 font-mono text-[10px]">
                    {m.role}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      m.twoFaEnabled
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {m.twoFaEnabled ? '2FA ON' : '2FA OFF'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex items-start gap-4 text-xs">
        <Lock className="w-5 h-5 text-[#123C2D] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-[#123C2D]">Active Security Posture:</span> AES-256-GCM encryption for emergency contacts and guide CNICs, HMAC-SHA256 webhook verification (Stripe &amp; Safepay), and RBAC-guarded audit logs.
        </div>
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
      </div>
    </div>
  );
}
