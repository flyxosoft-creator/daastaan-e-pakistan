'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';

interface AdminBookingItem {
  id: string;
  startDate: string;
  partySize: number;
  status: string;
  totalPkr: number;
  gateway: string;
  safetyLayerOn: boolean;
  customer?: { id: string; name: string; email: string };
  guide?: { id: string; name: string };
  package?: {
    id: string;
    title: string;
    city?: { name: string };
  };
  payment?: {
    status: string;
    gateway: string;
    chargedAmount: number;
    currency: string;
  } | null;
}

export default function BookingsManagementPage() {
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchLiveBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (searchTerm.trim()) qs.set('search', searchTerm.trim());

      const res = await fetch(`/api/bookings?${qs.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || json?.error || 'Failed to fetch bookings');
      }
      setBookings(Array.isArray(json) ? json : json?.items || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load bookings from API');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    fetchLiveBookings();
  }, [fetchLiveBookings]);

  const handleExportCsv = () => {
    const header = [
      'Booking ID',
      'Customer',
      'Email',
      'Package',
      'City',
      'Start Date',
      'Party Size',
      'Guide',
      'Status',
      'Gateway',
      'Total (PKR)',
    ];
    const rows = bookings.map((b) => [
      b.id,
      b.customer?.name || '',
      b.customer?.email || '',
      b.package?.title || '',
      b.package?.city?.name || '',
      b.startDate?.split('T')[0] || '',
      String(b.partySize),
      b.guide?.name || '',
      b.status,
      b.gateway,
      String(Math.round(b.totalPkr / 100)),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daastaan-bookings-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Bookings Management
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Review live reservations, guide assignments, payment reconciliation &amp; lifecycle transitions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchLiveBookings}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold rounded-xl hover:bg-gray-50 transition shadow-sm cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh Live'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 bg-[#123C2D] text-white text-xs font-bold rounded-xl hover:bg-[#1a5540] transition shadow-sm cursor-pointer"
          >
            Download CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by customer, booking ID, tour..."
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#B99550] focus:bg-white transition"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 text-gray-700 focus:outline-none focus:border-[#B99550] w-full sm:w-auto"
        >
          <option value="">All Statuses</option>
          <option value="PENDING_PAYMENT">Pending Payment</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">Booking ID</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Experience</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Assigned Guide</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Gateway</th>
                <th className="py-3.5 px-4 text-right">Total (PKR)</th>
                <th className="py-3.5 px-4 text-center">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-400">
                    Loading live reservations from database...
                  </td>
                </tr>
              )}
              {!loading &&
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50/70 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#123C2D]">
                      <Link href={`/bookings/${b.id}`} className="hover:underline">
                        {b.id.slice(0, 12)}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-gray-900">
                        {b.customer?.name || 'Traveller'}
                      </div>
                      <div className="text-[10px] text-gray-400">{b.customer?.email || ''}</div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-gray-800">
                      <div>{b.package?.title || 'Package'}</div>
                      <div className="text-[10px] text-gray-400">
                        {b.package?.city?.name || 'Pakistan'} • {b.partySize}{' '}
                        {b.partySize === 1 ? 'guest' : 'guests'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">
                      {b.startDate ? b.startDate.split('T')[0] : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-[#123C2D] font-medium">
                      {b.guide?.name || 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3.5 px-4 text-[11px] font-mono text-gray-600">
                      {b.gateway}
                      {b.payment?.status ? ` (${b.payment.status})` : ''}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#123C2D]">
                      ₨ {Math.round(b.totalPkr / 100).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Link
                        href={`/bookings/${b.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-bold text-[#123C2D] hover:bg-[#FAF6ED] transition"
                      >
                        <span>Details</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#B99550]" />
                      </Link>
                    </td>
                  </tr>
                ))}

              {!loading && bookings.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    No bookings found matching these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'IN_PROGRESS':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Clock className="w-3 h-3 animate-pulse" />
          In Progress
        </span>
      );
    case 'CONFIRMED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
          <CheckCircle2 className="w-3 h-3" />
          Confirmed
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700 border border-gray-200">
          Completed
        </span>
      );
    case 'PENDING_PAYMENT':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          <AlertCircle className="w-3 h-3" />
          Pending Payment
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
          <XCircle className="w-3 h-3" />
          Cancelled
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-50 text-gray-600">
          {status}
        </span>
      );
  }
}
