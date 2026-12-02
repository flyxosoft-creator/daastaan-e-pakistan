'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Tag,
  Plus,
  Trash2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';

interface PromoCodeItem {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FLAT_PKR';
  discountValue: number;
  minAmountPkr: number | null;
  maxUses: number | null;
  maxPerUser: number;
  usedCount: number;
  validFrom: string;
  validUntil: string;
  applicableTiers: string[];
  isActive: boolean;
}

export default function PromoCodesAdminPage() {
  const [promos, setPromos] = useState<PromoCodeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [busy, setBusy] = useState(false);

  // Create form
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FLAT_PKR'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState(10);
  const [minAmountRupees, setMinAmountRupees] = useState(0);
  const [maxUses, setMaxUses] = useState(100);
  const [maxPerUser, setMaxPerUser] = useState(1);
  const [validFrom, setValidFrom] = useState(new Date().toISOString().split('T')[0]);
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 90 * 86_400_000).toISOString().split('T')[0],
  );

  const loadPromos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/promo-codes', { cache: 'no-store' });
      const json = await res.json().catch(() => []);
      if (!res.ok) throw new Error(json?.message || json?.error || 'Failed to load promo codes');
      setPromos(Array.isArray(json) ? json : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to fetch promo codes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPromos();
  }, [loadPromos]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const value =
        discountType === 'FLAT_PKR'
          ? Math.round(Number(discountValue) * 100)
          : Math.round(Number(discountValue));

      const res = await fetch('/api/promo-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discountType,
          discountValue: value,
          minAmountPkr: minAmountRupees > 0 ? Math.round(minAmountRupees * 100) : null,
          maxUses: maxUses > 0 ? Number(maxUses) : null,
          maxPerUser: Number(maxPerUser) || 1,
          validFrom,
          validUntil,
          isActive: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Promo creation failed');
      setShowModal(false);
      setCode('');
      await loadPromos();
    } catch (err: any) {
      setError(err?.message || 'Unable to create promo code');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (p: PromoCodeItem) => {
    const res = await fetch(`/api/promo-codes/${encodeURIComponent(p.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    if (res.ok) {
      setPromos((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, isActive: !p.isActive } : item)),
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete or deactivate this promo code?')) return;
    const res = await fetch(`/api/promo-codes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadPromos();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Promo Codes Engine
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Configure percentage or flat-PKR campaign discounts, usage caps &amp; validity windows
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadPromos}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold rounded-xl cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#123C2D] text-[#FAF6ED] text-xs font-bold rounded-xl hover:bg-[#1a5540] cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#B99550]" />
            <span>New Promo Code</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Discount</th>
                <th className="py-3.5 px-4">Redemptions</th>
                <th className="py-3.5 px-4">Validity Window</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {promos.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50/70">
                  <td className="py-3.5 px-4 font-mono font-bold text-[#123C2D] flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-[#B99550]" /> {p.code}
                  </td>
                  <td className="py-3.5 px-4 font-semibold">
                    {p.discountType === 'PERCENTAGE'
                      ? `${p.discountValue}% OFF`
                      : `₨ ${Math.round(p.discountValue / 100).toLocaleString()} OFF`}
                  </td>
                  <td className="py-3.5 px-4">
                    {p.usedCount} / {p.maxUses ?? '∞'} (max {p.maxPerUser}/user)
                  </td>
                  <td className="py-3.5 px-4 text-gray-500">
                    {p.validFrom.split('T')[0]} → {p.validUntil.split('T')[0]}
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleToggle(p)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                        p.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {p.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </button>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && promos.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No promo codes configured.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="p-5 bg-[#123C2D] text-[#FAF6ED] flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">Create Promo Code</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-gray-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="font-bold text-gray-700 block mb-1">Promo Code *</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="DAASTAAN15"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 font-mono uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FLAT_PKR">Flat PKR (Rs)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">
                    {discountType === 'PERCENTAGE' ? 'Percent (1-90)' : 'Amount (PKR)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Min PKR</label>
                  <input
                    type="number"
                    min={0}
                    value={minAmountRupees}
                    onChange={(e) => setMinAmountRupees(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Max Uses</label>
                  <input
                    type="number"
                    min={1}
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Per User</label>
                  <input
                    type="number"
                    min={1}
                    value={maxPerUser}
                    onChange={(e) => setMaxPerUser(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Valid From</label>
                  <input
                    type="date"
                    required
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Valid Until</label>
                  <input
                    type="date"
                    required
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#123C2D] text-[#FAF6ED] font-bold cursor-pointer"
                >
                  {busy ? 'Creating...' : 'Create Promo Code'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
