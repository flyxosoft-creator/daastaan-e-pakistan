'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  RefreshCw,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Search,
  Users,
} from 'lucide-react';

interface PaymentItem {
  id: string;
  bookingId: string;
  gateway: string;
  gatewayPaymentId: string;
  amountPkr: number;
  currency: string;
  chargedAmount: number;
  status: string;
  booking?: {
    id: string;
    status: string;
    startDate: string;
    customer?: { name: string; email: string };
    package?: { title: string };
  };
}

interface GuidePayoutRow {
  guideId: string;
  name: string;
  city: string;
  whatsappNumber?: string | null;
  completedTours: number;
  unpaidTours: number;
  grossBookingPkr: number;
  unpaidPayoutPkr: number;
  settledPayoutPkr: number;
  lastPaidAt?: string | null;
}

export default function PaymentsReconciliationPage() {
  const [tab, setTab] = useState<'TRANSACTIONS' | 'PAYOUTS'>('TRANSACTIONS');
  const [items, setItems] = useState<PaymentItem[]>([]);
  const [payouts, setPayouts] = useState<GuidePayoutRow[]>([]);
  const [summary, setSummary] = useState({
    totalSucceededPkr: 0,
    succeededCount: 0,
    refundedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [gatewayFilter, setGatewayFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (gatewayFilter) qs.set('gateway', gatewayFilter);
      if (statusFilter) qs.set('status', statusFilter);

      const [payRes, payoutRes] = await Promise.all([
        fetch(`/api/payments?${qs.toString()}`, { cache: 'no-store' }),
        fetch('/api/analytics/guide-payouts', { cache: 'no-store' }),
      ]);
      const json = await payRes.json().catch(() => ({}));
      if (!payRes.ok) throw new Error(json?.message || json?.error || 'Failed to load payments');
      setItems(json.items || []);
      if (json.summary) setSummary(json.summary);

      if (payoutRes.ok) {
        const pJson = await payoutRes.json().catch(() => []);
        setPayouts(Array.isArray(pJson) ? pJson : []);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load payment ledger');
    } finally {
      setLoading(false);
    }
  }, [search, gatewayFilter, statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleRefund = async (p: PaymentItem) => {
    const reason = prompt(
      `Issue full refund of ${(p.chargedAmount / 100).toFixed(2)} ${p.currency} for booking ${p.bookingId}? Enter reason:`,
      'Customer cancellation request',
    );
    if (reason === null) return;

    setBusyId(p.id);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(`/api/payments/${encodeURIComponent(p.id)}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Refund failed');
      setToast(`Payment ${p.gatewayPaymentId} refunded cleanly.`);
      await loadPayments();
    } catch (err: any) {
      setError(err?.message || 'Refund request error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkPaid = async (row: GuidePayoutRow) => {
    const ref = prompt(
      `Settle ${row.unpaidTours} completed tour(s) (₨ ${Math.round(row.unpaidPayoutPkr / 100).toLocaleString()}) for ${row.name}? Enter bank/JazzCash reference:`,
      `PAYOUT-${new Date().toISOString().split('T')[0]}`,
    );
    if (ref === null) return;

    setBusyId(row.guideId);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(
        `/api/analytics/guide-payouts/${encodeURIComponent(row.guideId)}/mark-paid`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reference: ref }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Settlement failed');
      setToast(`Marked ${json.settledCount} tours as paid for ${row.name}.`);
      await loadPayments();
    } catch (err: any) {
      setError(err?.message || 'Unable to settle guide payout');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Payments, Refunds &amp; Guide Payouts
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Reconcile Stripe/Safepay settlements, issue refunds, and settle completed guide payouts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('TRANSACTIONS')}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                tab === 'TRANSACTIONS' ? 'bg-[#123C2D] text-white' : 'text-gray-600'
              }`}
            >
              Transactions
            </button>
            <button
              type="button"
              onClick={() => setTab('PAYOUTS')}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                tab === 'PAYOUTS' ? 'bg-[#123C2D] text-white' : 'text-gray-600'
              }`}
            >
              Guide Payouts
            </button>
          </div>
          <button
            type="button"
            onClick={loadPayments}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold rounded-xl cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
            Settled Gross Revenue (PKR)
          </span>
          <p className="text-2xl font-serif font-bold text-[#123C2D] mt-1">
            ₨ {Math.round(summary.totalSucceededPkr / 100).toLocaleString()}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
            Successful Charges
          </span>
          <p className="text-2xl font-serif font-bold text-emerald-700 mt-1">
            {summary.succeededCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
            Refunded Transactions
          </span>
          <p className="text-2xl font-serif font-bold text-amber-700 mt-1">
            {summary.refundedCount}
          </p>
        </div>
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

      {tab === 'TRANSACTIONS' ? (
        <>
          <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search gateway ID, booking ID, customer..."
                className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50"
              />
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            </div>

            <div className="flex gap-3 w-full sm:w-auto">
              <select
                value={gatewayFilter}
                onChange={(e) => setGatewayFilter(e.target.value)}
                className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50"
              >
                <option value="">All Gateways</option>
                <option value="STRIPE">Stripe</option>
                <option value="SAFEPAY">Safepay</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50"
              >
                <option value="">All States</option>
                <option value="SUCCESS">Success</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase text-[10px]">
                    <th className="py-3.5 px-4">Gateway &amp; Reference</th>
                    <th className="py-3.5 px-4">Booking &amp; Customer</th>
                    <th className="py-3.5 px-4 text-right">Charged</th>
                    <th className="py-3.5 px-4 text-right">PKR Value</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-center">Refund Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {items.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 font-bold text-[#123C2D]">
                          <CreditCard className="w-3.5 h-3.5 text-[#B99550]" />
                          <span>{p.gateway}</span>
                        </div>
                        <div className="text-[10px] font-mono text-gray-400">
                          {p.gatewayPaymentId}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/bookings/${p.bookingId}`}
                          className="font-mono font-bold text-[#123C2D] hover:underline"
                        >
                          {p.bookingId.slice(0, 12)}
                        </Link>
                        <div className="text-[11px] text-gray-600">
                          {p.booking?.customer?.name || 'Customer'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        {(p.chargedAmount / 100).toFixed(2)} {p.currency}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#123C2D]">
                        ₨ {Math.round(p.amountPkr / 100).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            p.status === 'SUCCESS'
                              ? 'bg-emerald-50 text-emerald-700'
                              : p.status === 'REFUNDED'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {p.status === 'SUCCESS' ? (
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleRefund(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 font-bold text-[11px] cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Refund
                          </button>
                        ) : (
                          <span className="text-[11px] text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!loading && items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-gray-400">
                        No payment transactions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase text-[10px]">
                  <th className="py-3.5 px-4">Guide &amp; City</th>
                  <th className="py-3.5 px-4 text-center">Completed Tours</th>
                  <th className="py-3.5 px-4 text-center">Unpaid Tours</th>
                  <th className="py-3.5 px-4 text-right">Due Payout (80%)</th>
                  <th className="py-3.5 px-4 text-right">Settled Total</th>
                  <th className="py-3.5 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {payouts.map((row) => (
                  <tr key={row.guideId} className="hover:bg-gray-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2 font-bold text-[#123C2D]">
                        <Users className="w-3.5 h-3.5 text-[#B99550]" />
                        <span>{row.name}</span>
                      </div>
                      <div className="text-[10px] text-gray-400">
                        {row.city} {row.whatsappNumber ? `• ${row.whatsappNumber}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold">{row.completedTours}</td>
                    <td className="py-3.5 px-4 text-center font-bold text-amber-700">
                      {row.unpaidTours}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#123C2D]">
                      ₨ {Math.round(row.unpaidPayoutPkr / 100).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-emerald-700 font-semibold">
                      ₨ {Math.round(row.settledPayoutPkr / 100).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {row.unpaidTours > 0 ? (
                        <button
                          type="button"
                          disabled={busyId === row.guideId}
                          onClick={() => handleMarkPaid(row)}
                          className="px-3 py-1.5 rounded-lg bg-[#123C2D] text-[#FAF6ED] text-[11px] font-bold cursor-pointer"
                        >
                          Mark as Paid
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-700 font-semibold">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && payouts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-400">
                      No completed tours awaiting payout settlement.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
