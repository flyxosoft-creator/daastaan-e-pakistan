'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  CalendarCheck,
  CreditCard,
  Users,
  Star,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  Mail,
} from 'lucide-react';

interface DashboardMetrics {
  totalBookings: number;
  confirmedBookings: number;
  inProgressBookings: number;
  completedBookings: number;
  activeGuides: number;
  pendingReviews: number;
  approvedReviews: number;
  activeSubscribers: number;
  openSosCount: number;
  totalRevenuePkr: number;
  avgGuideRating: number;
  topPackages: {
    id: string;
    title: string;
    tier: string;
    bookingCount: number;
    rating: number;
    city?: { name: string };
  }[];
  recentBookings: {
    id: string;
    startDate: string;
    status: string;
    totalPkr: number;
    customer?: { name: string; email: string };
    guide?: { name: string };
    package?: { title: string; city?: { name: string } };
  }[];
}

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<'ALL' | '30D' | '90D'>('ALL');

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (range === '30D') {
        qs.set('startDate', new Date(Date.now() - 30 * 86_400_000).toISOString());
      } else if (range === '90D') {
        qs.set('startDate', new Date(Date.now() - 90 * 86_400_000).toISOString());
      }

      const res = await fetch(`/api/analytics?${qs.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || json?.error || 'Failed to load analytics');
      }
      setMetrics(json);
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard analytics');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const exportCsv = () => {
    if (!metrics) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Bookings', String(metrics.totalBookings)],
      ['Confirmed Bookings', String(metrics.confirmedBookings)],
      ['In Progress Bookings', String(metrics.inProgressBookings)],
      ['Completed Bookings', String(metrics.completedBookings)],
      ['Active Guides', String(metrics.activeGuides)],
      ['Revenue (PKR)', String(Math.round(metrics.totalRevenuePkr / 100))],
      ['Average Guide Rating', String(metrics.avgGuideRating)],
      ['Approved Reviews', String(metrics.approvedReviews)],
      ['Pending Reviews', String(metrics.pendingReviews)],
      ['Active Newsletter Subscribers', String(metrics.activeSubscribers)],
      ['Open SOS Alerts', String(metrics.openSosCount)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daastaan-analytics-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Operations Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Live commercial telemetry, active bookings, safety alerts &amp; guide performance
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as any)}
            className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-white text-gray-700"
          >
            <option value="ALL">All Time</option>
            <option value="30D">Last 30 Days</option>
            <option value="90D">Last 90 Days</option>
          </select>
          <button
            type="button"
            onClick={loadMetrics}
            disabled={loading}
            className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!metrics}
            className="px-4 py-2 bg-[#123C2D] text-white text-xs font-bold rounded-xl hover:bg-[#1a5540] transition shadow-sm cursor-pointer disabled:opacity-50"
          >
            Export Report
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {metrics && metrics.openSosCount > 0 && (
        <Link
          href="/safety"
          className="flex items-center justify-between p-4 rounded-2xl bg-red-50 border-2 border-red-400 text-red-900 text-xs font-bold"
        >
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            {metrics.openSosCount} Active SOS Alert(s) require immediate operations attention
          </span>
          <span className="underline">Open Safety Board →</span>
        </Link>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Confirmed & Completed Bookings"
          value={loading ? '...' : String(metrics?.totalBookings ?? 0)}
          change={`${metrics?.confirmedBookings ?? 0} confirmed`}
          trend="up"
          icon={CalendarCheck}
          subtext={`${metrics?.inProgressBookings ?? 0} in progress • ${metrics?.completedBookings ?? 0} completed`}
        />
        <StatCard
          title="Settled Revenue (PKR)"
          value={
            loading
              ? '...'
              : `₨ ${Math.round((metrics?.totalRevenuePkr || 0) / 100).toLocaleString()}`
          }
          change="Live Ledger"
          trend="up"
          icon={CreditCard}
          subtext="Verified Stripe & Safepay payments"
        />
        <StatCard
          title="Active Verified Guides"
          value={loading ? '...' : String(metrics?.activeGuides ?? 0)}
          change="Police Cleared"
          trend="up"
          icon={Users}
          subtext={`${metrics?.pendingReviews ?? 0} reviews pending moderation`}
        />
        <StatCard
          title="Avg Guide Rating"
          value={loading ? '...' : `${metrics?.avgGuideRating || 0} ★`}
          change={`${metrics?.approvedReviews ?? 0} reviews`}
          trend="up"
          icon={Star}
          subtext={`${metrics?.activeSubscribers ?? 0} active newsletter subscribers`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <h2 className="font-serif text-lg font-bold text-[#123C2D]">Recent Bookings</h2>
            <Link
              href="/bookings"
              className="text-xs font-bold text-[#123C2D] hover:text-[#B99550] flex items-center gap-1 transition"
            >
              <span>Manage All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-gray-400 border-b border-gray-100 uppercase tracking-wider text-[10px]">
                  <th className="py-2.5">Customer</th>
                  <th className="py-2.5">Package</th>
                  <th className="py-2.5">Guide</th>
                  <th className="py-2.5">Status</th>
                  <th className="py-2.5 text-right">Total (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {(metrics?.recentBookings || []).map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50/70">
                    <td className="py-3 font-medium text-gray-800">
                      <Link href={`/bookings/${b.id}`} className="hover:underline">
                        {b.customer?.name || 'Traveller'}
                      </Link>
                    </td>
                    <td className="py-3 text-gray-600">{b.package?.title}</td>
                    <td className="py-3 text-gray-600">{b.guide?.name || '—'}</td>
                    <td className="py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3 text-right font-bold text-[#123C2D]">
                      ₨ {Math.round(b.totalPkr / 100).toLocaleString()}
                    </td>
                  </tr>
                ))}
                {!loading && (metrics?.recentBookings || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400">
                      No bookings recorded in the selected window.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#123C2D] pb-3 border-b border-gray-100">
            Top Performing Packages
          </h2>
          <div className="space-y-3 text-xs">
            {(metrics?.topPackages || []).map((pkg) => (
              <Link
                key={pkg.id}
                href={`/packages/${pkg.id}`}
                className="block p-3 rounded-xl bg-gray-50 hover:bg-[#FAF6ED] transition border border-gray-100"
              >
                <div className="flex justify-between font-bold text-[#123C2D]">
                  <span className="truncate max-w-[180px]">{pkg.title}</span>
                  <span>{pkg.bookingCount} bookings</span>
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  {pkg.city?.name || 'Pakistan'} • {pkg.tier} • {pkg.rating.toFixed(1)} ★
                </div>
              </Link>
            ))}
            {!loading && (metrics?.topPackages || []).length === 0 && (
              <p className="text-xs text-gray-400">No published packages yet.</p>
            )}
          </div>
          <Link
            href="/newsletter"
            className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs font-bold text-[#123C2D] hover:text-[#B99550]"
          >
            <span className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#B99550]" />
              Newsletter Subscribers
            </span>
            <span>{metrics?.activeSubscribers ?? 0} active →</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
