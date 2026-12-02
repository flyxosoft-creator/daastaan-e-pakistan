'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Star,
  CheckCircle,
  XCircle,
  Search,
  RefreshCw,
  Trash2,
  AlertCircle,
} from 'lucide-react';

interface ReviewItem {
  id: string;
  bookingId: string;
  rating: number;
  title: string | null;
  body: string;
  photos: string[];
  createdAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
  rejectionReason?: string | null;
  customer?: { name: string; email: string; country?: string | null };
  package?: { id: string; title: string; slug: string };
}

export default function ReviewsModerationPage() {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());

      const res = await fetch(`/api/reviews?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json().catch(() => []);
      if (!res.ok) {
        throw new Error(json?.message || json?.error || 'Failed to load reviews');
      }
      setReviews(Array.isArray(json) ? json : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load review moderation queue');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleModerate = async (
    rev: ReviewItem,
    nextStatus: 'APPROVED' | 'REJECTED' | 'HIDDEN',
  ) => {
    let rejectionReason: string | undefined;
    if (nextStatus === 'REJECTED') {
      const reason = prompt(
        `Enter rejection reason to email ${rev.customer?.name || 'traveller'}:`,
        'Contains prohibited contact information or off-topic content.',
      );
      if (!reason) return;
      rejectionReason = reason;
    }

    setBusyId(rev.id);
    setError(null);
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(rev.id)}/moderate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, rejectionReason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Moderation update failed');
      await loadReviews();
    } catch (err: any) {
      setError(err?.message || 'Failed to moderate review');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Permanently delete this review and recalculate package rating?')) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      await loadReviews();
    } catch (err: any) {
      setError(err?.message || 'Unable to delete review');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Reviews Moderation Queue
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Approve verified post-trip reviews to update live package ratings, or reject with feedback
          </p>
        </div>

        <button
          type="button"
          onClick={loadReviews}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-gray-200 text-xs font-bold rounded-xl cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Queue</span>
        </button>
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reviews by customer or package..."
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved (Live)</option>
          <option value="REJECTED">Rejected</option>
          <option value="HIDDEN">Hidden</option>
        </select>
      </div>

      <div className="space-y-4">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4 text-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#123C2D] text-sm">
                    {rev.customer?.name || 'Traveller'}
                  </span>
                  <span className="text-gray-400">• {rev.package?.title}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      rev.status === 'APPROVED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : rev.status === 'PENDING'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {rev.status}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 text-[#E5B558]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#E5B558]" />
                  ))}
                  <span className="text-[11px] text-gray-400 ml-2">
                    Booking #{rev.bookingId.slice(0, 10)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {rev.status !== 'APPROVED' && (
                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => handleModerate(rev, 'APPROVED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Approve
                  </button>
                )}
                {rev.status !== 'REJECTED' && (
                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => handleModerate(rev, 'REJECTED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === rev.id}
                  onClick={() => handleDelete(rev.id)}
                  className="p-1.5 rounded-lg border border-gray-200 text-red-500 hover:bg-red-50 cursor-pointer"
                  title="Delete permanently"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {rev.title && <h3 className="font-bold text-gray-900">{rev.title}</h3>}
            <p className="text-gray-700 leading-relaxed">{rev.body}</p>
            {rev.rejectionReason && (
              <p className="text-[11px] text-red-600 font-semibold">
                Rejection reason: {rev.rejectionReason}
              </p>
            )}
          </div>
        ))}

        {!loading && reviews.length === 0 && (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-xs text-gray-400">
            No customer reviews match the current filter.
          </div>
        )}
      </div>
    </div>
  );
}
