'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  User,
  MapPin,
  Calendar,
  CreditCard,
  ShieldCheck,
  Save,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface GuideOption {
  id: string;
  name: string;
  city?: { id: string; name: string };
}

export default function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolved = React.use(params);
  const [booking, setBooking] = useState<any>(null);
  const [guides, setGuides] = useState<GuideOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedGuideId, setSelectedGuideId] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(resolved.id)}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Booking not found');
      setBooking(json);
      setSelectedStatus(json.status);
      setSelectedGuideId(json.guideId || json.guide?.id || '');
      setInternalNotes(json.internalNotes || '');

      const cityId = json.package?.city?.id;
      const guidesRes = await fetch(
        `/api/guides?status=ACTIVE${cityId ? `&cityId=${encodeURIComponent(cityId)}` : ''}`,
        { cache: 'no-store' },
      );
      if (guidesRes.ok) {
        const g = await guidesRes.json().catch(() => []);
        setGuides(Array.isArray(g) ? g : g?.items || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load booking');
    } finally {
      setLoading(false);
    }
  }, [resolved.id]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const handleStatusSave = async () => {
    setBusy(true);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(resolved.id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: selectedStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Status update failed');
      setToast(`Status transitioned to ${selectedStatus}.`);
      await loadBooking();
    } catch (err: any) {
      setError(err?.message || 'Status update error');
    } finally {
      setBusy(false);
    }
  };

  const handleGuideReassign = async () => {
    if (!selectedGuideId) return;
    setBusy(true);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(resolved.id)}/assign-guide`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ guideId: selectedGuideId }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Guide reassignment failed');
      setToast('Guide assignment updated.');
      await loadBooking();
    } catch (err: any) {
      setError(err?.message || 'Reassignment error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    setBusy(true);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(resolved.id)}/notes`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ internalNotes }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Failed to save notes');
      setToast('Operations notes saved.');
    } catch (err: any) {
      setError(err?.message || 'Notes update failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-xs text-gray-500">Loading booking detail...</div>;
  }

  if (!booking) {
    return (
      <div className="p-8 text-xs text-red-600">
        {error || 'Booking record could not be loaded.'}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      <div className="flex items-center justify-between gap-4 border-b border-gray-200 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/bookings"
            className="p-2 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl font-bold text-[#123C2D]">
              Booking Operations
            </h1>
            <p className="text-xs font-mono text-gray-500">{booking.id}</p>
          </div>
        </div>
        <Link
          href="/payments"
          className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#123C2D] hover:bg-gray-50"
        >
          View Payments &amp; Refunds
        </Link>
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Trip & Customer Card */}
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4 text-xs">
            <h2 className="font-serif text-lg font-bold text-[#123C2D]">
              {booking.package?.title}
            </h2>
            <div className="grid grid-cols-2 gap-4 text-gray-600">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#B99550]" />
                <span>{booking.package?.city?.name || 'Pakistan'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#B99550]" />
                <span>
                  {booking.startDate?.split('T')[0]} → {booking.endDate?.split('T')[0]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#B99550]" />
                <span>
                  {booking.customer?.name} ({booking.customer?.email})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>
                  Universal Safety:{' '}
                  {booking.safetyLayerOn ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            </div>

            {booking.pickupLocation && (
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                <span className="font-bold text-gray-500 uppercase text-[10px] block">
                  Pickup Location
                </span>
                <span className="text-gray-800">{booking.pickupLocation}</span>
              </div>
            )}

            {booking.specialRequests && (
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                <span className="font-bold text-gray-500 uppercase text-[10px] block">
                  Special Requests
                </span>
                <span className="text-gray-800">{booking.specialRequests}</span>
              </div>
            )}

            {Array.isArray(booking.addOns) && booking.addOns.length > 0 && (
              <div className="pt-2 border-t border-gray-100">
                <span className="font-bold text-gray-500 uppercase text-[10px] block mb-2">
                  Selected Add-Ons
                </span>
                <ul className="space-y-1">
                  {booking.addOns.map((ba: any) => (
                    <li key={ba.id} className="flex justify-between">
                      <span>{ba.addOn?.name || ba.addOnId}</span>
                      <span className="font-bold">
                        ₨ {Math.round(ba.pricePkr / 100).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3 text-xs">
            <h3 className="font-serif text-base font-bold text-[#123C2D]">
              Internal Operations Notes
            </h3>
            <textarea
              rows={4}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Dispatch log, driver number, hotel concierge remarks..."
              className="w-full border border-gray-300 rounded-xl p-3 bg-gray-50 focus:bg-white focus:outline-none focus:border-[#B99550]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveNotes}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123C2D] text-[#FAF6ED] font-bold rounded-xl cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-[#B99550]" /> Save Notes
            </button>
          </div>
        </div>

        {/* Controls Sidebar */}
        <div className="space-y-6 text-xs">
          <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm space-y-3">
            <h3 className="font-serif text-base font-bold text-[#123C2D]">
              Lifecycle Status
            </h3>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-gray-50 font-semibold"
            >
              <option value="PENDING_PAYMENT">PENDING_PAYMENT</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={handleStatusSave}
              className="w-full py-2 bg-[#123C2D] text-[#FAF6ED] font-bold rounded-xl cursor-pointer"
            >
              Update Status
            </button>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm space-y-3">
            <h3 className="font-serif text-base font-bold text-[#123C2D]">
              Assigned Guide
            </h3>
            <select
              value={selectedGuideId}
              onChange={(e) => setSelectedGuideId(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-gray-50"
            >
              {guides.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={handleGuideReassign}
              className="w-full py-2 bg-[#FAF6ED] text-[#123C2D] border border-[#B99550] font-bold rounded-xl cursor-pointer"
            >
              Reassign Guide
            </button>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm space-y-2">
            <h3 className="font-serif text-base font-bold text-[#123C2D] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#B99550]" /> Payment Ledger
            </h3>
            <div className="flex justify-between">
              <span className="text-gray-500">Total (PKR):</span>
              <span className="font-bold text-[#123C2D]">
                ₨ {Math.round(booking.totalPkr / 100).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Charged ({booking.currency}):</span>
              <span className="font-bold">
                {(booking.chargedAmount / 100).toFixed(2)} {booking.currency}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Gateway:</span>
              <span className="font-mono">{booking.gateway}</span>
            </div>
            {booking.payment && (
              <div className="flex justify-between">
                <span className="text-gray-500">Status:</span>
                <span className="font-bold text-emerald-700">
                  {booking.payment.status}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
