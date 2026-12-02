'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Mail, RefreshCw, Trash2, Download, AlertCircle } from 'lucide-react';

interface SubscriberItem {
  id: string;
  email: string;
  gdprConsent: boolean;
  isActive: boolean;
  subscribedAt: string;
}

export default function NewsletterAdminPage() {
  const [items, setItems] = useState<SubscriberItem[]>([]);
  const [counts, setCounts] = useState({ totalCount: 0, activeCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/newsletter', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Failed to load subscribers');
      setItems(json.items || []);
      setCounts({
        totalCount: json.totalCount || 0,
        activeCount: json.activeCount || 0,
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to load subscribers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExport = () => {
    const csv = [
      ['Email', 'Active', 'GDPR Consent', 'Subscribed At'],
      ...items.map((s) => [s.email, String(s.isActive), String(s.gdprConsent), s.subscribedAt]),
    ]
      .map((r) => r.map((v) => `"${v}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daastaan-newsletter-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove subscriber record?')) return;
    const res = await fetch(`/api/newsletter/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Newsletter Audience
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {counts.activeCount} active subscribers out of {counts.totalCount} total signups
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-xs font-bold rounded-xl cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123C2D] text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Export CSV</span>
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
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase text-[10px]">
              <th className="py-3.5 px-4">Email Address</th>
              <th className="py-3.5 px-4">GDPR Consent</th>
              <th className="py-3.5 px-4">Subscribed Date</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-center">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((sub) => (
              <tr key={sub.id} className="hover:bg-gray-50/70">
                <td className="py-3.5 px-4 font-semibold text-[#123C2D] flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#B99550]" /> {sub.email}
                </td>
                <td className="py-3.5 px-4">{sub.gdprConsent ? 'Granted' : 'Implicit'}</td>
                <td className="py-3.5 px-4 text-gray-500">{sub.subscribedAt.split('T')[0]}</td>
                <td className="py-3.5 px-4">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      sub.isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {sub.isActive ? 'ACTIVE' : 'UNSUBSCRIBED'}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => handleDelete(sub.id)}
                    className="text-red-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-gray-400">
                  No subscribers recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
