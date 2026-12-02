'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import {
  ShieldCheck,
  Navigation,
  CheckCircle2,
  MapPin,
  Clock,
  AlertCircle,
} from 'lucide-react';

const CHECK_IN_STEPS = [
  { type: 'TRIP_START', label: 'Trip Start', desc: "I'm on the way to meet the guest" },
  { type: 'PICKUP_DONE', label: 'Pickup Done', desc: 'Customer is safely with me' },
  { type: 'TRIP_COMPLETE', label: 'Trip Complete', desc: 'Customer safely dropped off' },
] as const;

function GuidePortalContent() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams?.get('token') || '');
  const [guide, setGuide] = useState<any>(null);
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadTrips = useCallback(async (activeToken: string) => {
    if (!activeToken.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/safety/guide?token=${encodeURIComponent(activeToken.trim())}`,
        { cache: 'no-store' },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Invalid or expired guide link');
      setGuide(json.guide);
      setTrips(Array.isArray(json.trips) ? json.trips : []);
      try {
        localStorage.setItem('dep_guide_pwa_token', activeToken.trim());
      } catch {}
    } catch (err: any) {
      setError(err?.message || 'Unable to authenticate guide access link');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const paramToken = searchParams?.get('token');
    let saved = '';
    try {
      saved = localStorage.getItem('dep_guide_pwa_token') || '';
    } catch {}
    const resolved = paramToken || saved;
    if (resolved) {
      setToken(resolved);
      loadTrips(resolved);
    }
  }, [searchParams, loadTrips]);

  const handleCheckIn = async (bookingId: string, type: string, dayNumber?: number) => {
    setBusyKey(`${bookingId}:${type}`);
    setError(null);
    setToast(null);
    let coords: { lat?: number; lng?: number } = {};
    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 4000 }),
        );
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      } catch {}
    }

    try {
      const res = await fetch('/api/safety/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          bookingId,
          type,
          ...(dayNumber ? { dayNumber } : {}),
          ...coords,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Check-in failed');
      setToast(`Check-in ${type.replace('_', ' ')} recorded.`);
      await loadTrips(token);
    } catch (err: any) {
      setError(err?.message || 'Unable to record check-in');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-28 space-y-6">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#B99550]/30 shadow-md space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123C2D]/10 text-[#123C2D] text-[11px] font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B99550]" /> Guide Check-In PWA
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D] mt-2">
              {guide ? `Salaam, ${guide.name}` : 'Storyteller Check-In Console'}
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Perform your 3 mandatory safety check-ins on trip day directly from your mobile browser.
            </p>
          </div>
        </div>

        {!guide && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadTrips(token);
            }}
            className="flex flex-col sm:flex-row gap-2 pt-2"
          >
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your signed Guide Access Token from dispatch email..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-[#B99550]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-[#123C2D] text-white text-xs font-bold hover:bg-[#1a5540] cursor-pointer"
            >
              {loading ? 'Verifying...' : 'Load My Trips'}
            </button>
          </form>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {toast && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {trips.map((trip) => {
        const doneTypes = new Set((trip.checkIns || []).map((c: any) => c.type));
        return (
          <div
            key={trip.id}
            className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3">
              <div>
                <p className="text-[11px] font-mono text-gray-400">#{trip.id}</p>
                <h2 className="font-serif text-lg font-bold text-[#123C2D]">
                  {trip.package?.title || 'Guided Experience'}
                </h2>
                <p className="text-xs text-gray-500 flex items-center gap-3 mt-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#B99550]" />
                    {String(trip.startDate).split('T')[0]}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#B99550]" />
                    {trip.pickupLocation || trip.package?.city?.name || 'Rendezvous'}
                  </span>
                  <span>Guest: {trip.customer?.name || 'Traveller'} ({trip.partySize})</span>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#123C2D]/10 text-[#123C2D]">
                {trip.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CHECK_IN_STEPS.map((step) => {
                const isDone = doneTypes.has(step.type);
                const isBusy = busyKey === `${trip.id}:${step.type}`;
                return (
                  <button
                    key={step.type}
                    type="button"
                    disabled={isBusy || trip.status === 'COMPLETED'}
                    onClick={() => handleCheckIn(trip.id, step.type)}
                    className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                      isDone
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-[#FAF6ED] border-[#B99550]/30 hover:border-[#123C2D] text-[#123C2D]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold">{step.label}</span>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Navigation className="w-4 h-4 text-[#B99550]" />
                      )}
                    </div>
                    <p className="text-[11px] text-gray-600">
                      {isBusy ? 'Recording GPS check-in...' : isDone ? 'Completed' : step.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </main>
  );
}

export default function GuidePwaPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6ED]">
      <Header />
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center py-32 text-xs text-gray-500">
            Loading Guide Check-In Console...
          </div>
        }
      >
        <GuidePortalContent />
      </Suspense>
      <Footer />
    </div>
  );
}
