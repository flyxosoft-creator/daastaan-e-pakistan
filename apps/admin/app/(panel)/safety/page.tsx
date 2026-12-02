'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  MapPin,
  PhoneCall,
  User,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

export default function SafetyBoardPage() {
  const [activeTrips, setActiveTrips] = useState<any[]>([]);
  const [openSosEvents, setOpenSosEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadSafetyData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/safety', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || json?.error || 'Failed to load safety telemetry');
      }
      setActiveTrips(json.activeTrips || []);
      setOpenSosEvents(json.openSosEvents || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to fetch safety telemetry');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSafetyData();
    const timer = setInterval(loadSafetyData, 30_000);
    return () => clearInterval(timer);
  }, [loadSafetyData]);

  const handleCheckIn = async (
    bookingId: string,
    type: 'TRIP_START' | 'PICKUP_DONE' | 'TRIP_COMPLETE',
  ) => {
    setBusyId(`${bookingId}-${type}`);
    try {
      const res = await fetch('/api/safety/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, type }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message || 'Check-in failed');
      }
      await loadSafetyData();
    } catch (err: any) {
      setError(err?.message || 'Unable to submit guide check-in');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveSos = async (sosId: string) => {
    const notes = prompt(
      'Enter resolution summary for this emergency SOS alert:',
      'Contacted guide and guest; all safe and accounted for.',
    );
    if (notes === null) return;

    setBusyId(sosId);
    try {
      const res = await fetch(`/api/safety/sos/${encodeURIComponent(sosId)}/resolve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message || 'Failed to resolve SOS');
      }
      await loadSafetyData();
    } catch (err: any) {
      setError(err?.message || 'Unable to resolve SOS alert');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Live Safety &amp; Active Trips Board
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Real-time Web GPS telemetry, 3-step guide check-ins &amp; active SOS dispatch
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            Polling Every 30s
          </span>
          <button
            type="button"
            onClick={loadSafetyData}
            disabled={loading}
            className="p-2 border border-gray-200 rounded-xl bg-white hover:bg-gray-50 text-gray-600 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {openSosEvents.length > 0 ? (
        <div className="bg-rose-50 border-2 border-rose-500 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-rose-600" />
            <h2 className="text-lg font-bold text-rose-900 font-serif">
              EMERGENCY SOS ALERTS ({openSosEvents.length} OPEN)
            </h2>
          </div>

          <div className="space-y-3">
            {openSosEvents.map((sos) => (
              <div
                key={sos.id}
                className="bg-white rounded-xl p-4 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-bold text-rose-900">
                    Booking #{sos.bookingId} — {sos.booking?.package?.title || 'Tour'}
                  </div>
                  <div className="text-gray-600">
                    Guest: {sos.booking?.customer?.name} ({sos.booking?.customer?.phone || 'No phone'}) • Guide:{' '}
                    {sos.booking?.guide?.name} ({sos.booking?.guide?.whatsappNumber || 'No WhatsApp'})
                  </div>
                  <div className="text-rose-700 font-mono">
                    GPS: {sos.lat.toFixed(5)}, {sos.lng.toFixed(5)} •{' '}
                    <a
                      href={`https://maps.google.com/?q=${sos.lat},${sos.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-bold"
                    >
                      Open Google Maps
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === sos.id}
                  onClick={() => handleResolveSos(sos.id)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer self-start sm:self-auto"
                >
                  Resolve Alert
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-xs text-emerald-900 font-semibold">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>All active excursions operating normally. 0 open SOS incidents.</span>
          </div>
          <span className="text-[11px] text-emerald-700">All Clear</span>
        </div>
      )}

      <div className="space-y-4">
        {activeTrips.map((trip) => {
          const checkInTypes = new Set((trip.checkIns || []).map((c: any) => c.type));
          const lastLoc = trip.locationUpdates?.[0];

          return (
            <div
              key={trip.id}
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-5 text-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#123C2D]">{trip.id}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      {trip.status}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-bold text-[#123C2D] mt-1">
                    {trip.package?.title} ({trip.package?.city?.name || 'Pakistan'})
                  </h3>
                </div>
                <Link
                  href={`/bookings/${trip.id}`}
                  className="px-3.5 py-2 rounded-xl border border-gray-200 font-bold text-[#123C2D] hover:bg-gray-50 self-start"
                >
                  Open Booking
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-400 flex items-center gap-1">
                    <User className="w-3 h-3" /> Guest &amp; Guide
                  </span>
                  <div className="font-bold text-gray-900">{trip.customer?.name}</div>
                  <div className="text-gray-600">
                    Guide: {trip.guide?.name} ({trip.guide?.whatsappNumber || '—'})
                  </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#B99550]" /> Latest Web GPS Ping
                  </span>
                  {lastLoc ? (
                    <>
                      <div className="font-mono font-bold text-[#123C2D]">
                        {lastLoc.lat.toFixed(5)}, {lastLoc.lng.toFixed(5)}
                      </div>
                      <a
                        href={`https://maps.google.com/?q=${lastLoc.lat},${lastLoc.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#B99550] underline font-bold"
                      >
                        View Live Map Pin →
                      </a>
                    </>
                  ) : (
                    <div className="text-gray-400">No GPS ping recorded yet</div>
                  )}
                </div>

                <div className="p-3 bg-gray-50 rounded-xl space-y-2">
                  <span className="text-[10px] font-bold uppercase text-gray-400 flex items-center gap-1">
                    <PhoneCall className="w-3 h-3 text-[#B99550]" /> 3-Step Guide Check-In
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['TRIP_START', 'PICKUP_DONE', 'TRIP_COMPLETE'] as const).map(
                      (stepType) => {
                        const done = checkInTypes.has(stepType);
                        return (
                          <button
                            key={stepType}
                            type="button"
                            disabled={done || busyId === `${trip.id}-${stepType}`}
                            onClick={() => handleCheckIn(trip.id, stepType)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                              done
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-white border border-gray-300 text-gray-700 hover:bg-[#FAF6ED]'
                            }`}
                          >
                            {done && <CheckCircle className="w-3 h-3" />}
                            {stepType.replace('_', ' ')}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {!loading && activeTrips.length === 0 && (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-xs text-gray-400">
            No confirmed or in-progress trips awaiting telemetry right now.
          </div>
        )}
      </div>
    </div>
  );
}
