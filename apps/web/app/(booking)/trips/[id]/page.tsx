'use client';

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { useAuth } from '@/lib/auth-context';
import {
  ShieldAlert,
  ShieldCheck,
  MapPin,
  PhoneCall,
  AlertTriangle,
  Share2,
  Navigation,
  Copy,
  Check,
  Radio,
  AlertCircle,
} from 'lucide-react';

export default function ActiveTripSafetyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const tripId = resolvedParams.id;
  const { apiToken } = useAuth();

  const [telemetry, setTelemetry] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sosActive, setSosActive] = useState(false);
  const [sosCountdown, setSosCountdown] = useState<number | null>(null);
  const [sosBusy, setSosBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [gpsTrackingActive, setGpsTrackingActive] = useState(true);
  const [currentCoords, setCurrentCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    lastUpdated: string;
  } | null>(null);

  const lastPingAtRef = useRef(0);

  const loadTelemetry = useCallback(async () => {
    if (!apiToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/safety/trip/${encodeURIComponent(tripId)}`, {
        headers: { Authorization: `Bearer ${apiToken}` },
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Unable to load trip telemetry');
      setTelemetry(json);
      if (Array.isArray(json.sosEvents) && json.sosEvents.some((s: any) => !s.resolvedAt)) {
        setSosActive(true);
      }
      if (Array.isArray(json.locationUpdates) && json.locationUpdates[0]) {
        const last = json.locationUpdates[0];
        setCurrentCoords((prev) =>
          prev || {
            lat: Number(last.lat.toFixed(5)),
            lng: Number(last.lng.toFixed(5)),
            accuracy: Math.round(last.accuracy || 10),
            lastUpdated: new Date(last.capturedAt).toLocaleTimeString(),
          },
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load trip safety telemetry');
    } finally {
      setLoading(false);
    }
  }, [tripId, apiToken]);

  useEffect(() => {
    loadTelemetry();
  }, [loadTelemetry]);

  const flushQueuedPings = useCallback(async () => {
    if (!apiToken || typeof window === 'undefined') return;
    const key = `dep_gps_queue_${tripId}`;
    let queued: Array<{ lat: number; lng: number; accuracy?: number }> = [];
    try {
      queued = JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      queued = [];
    }
    if (!Array.isArray(queued) || queued.length === 0) return;

    const remaining: Array<{ lat: number; lng: number; accuracy?: number }> = [];
    for (const item of queued) {
      try {
        const res = await fetch('/api/safety/location', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiToken}`,
          },
          body: JSON.stringify({ bookingId: tripId, ...item }),
        });
        if (!res.ok) remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }
    try {
      if (remaining.length > 0) {
        localStorage.setItem(key, JSON.stringify(remaining.slice(-25)));
      } else {
        localStorage.removeItem(key);
      }
    } catch {}
  }, [tripId, apiToken]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', flushQueuedPings);
    void flushQueuedPings();
    return () => window.removeEventListener('online', flushQueuedPings);
  }, [flushQueuedPings]);

  const sendLocationPing = useCallback(
    async (lat: number, lng: number, accuracy?: number) => {
      if (!apiToken) return;
      try {
        const res = await fetch('/api/safety/location', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiToken}`,
          },
          body: JSON.stringify({ bookingId: tripId, lat, lng, accuracy }),
        });
        if (!res.ok) throw new Error('Ping queued');
        void flushQueuedPings();
      } catch {
        try {
          const key = `dep_gps_queue_${tripId}`;
          const prev = JSON.parse(localStorage.getItem(key) || '[]');
          const next = Array.isArray(prev) ? [...prev, { lat, lng, accuracy }].slice(-25) : [{ lat, lng, accuracy }];
          localStorage.setItem(key, JSON.stringify(next));
        } catch {}
      }
    },
    [tripId, apiToken, flushQueuedPings],
  );

  // Live Web Geolocation watcher sending throttled 60-second backend telemetry pings
  useEffect(() => {
    if (!gpsTrackingActive || !navigator.geolocation || !apiToken) return;

    const watcher = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        const accuracy = Math.round(pos.coords.accuracy);
        setCurrentCoords({
          lat,
          lng,
          accuracy,
          lastUpdated: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });

        const now = Date.now();
        if (now - lastPingAtRef.current >= 60_000) {
          lastPingAtRef.current = now;
          sendLocationPing(lat, lng, accuracy);
        }
      },
      () => {},
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );

    return () => navigator.geolocation.clearWatch(watcher);
  }, [gpsTrackingActive, apiToken, sendLocationPing]);

  const dispatchSosNow = useCallback(async () => {
    if (!apiToken) return;
    setSosBusy(true);
    setError(null);
    const lat = currentCoords?.lat ?? 31.5892;
    const lng = currentCoords?.lng ?? 74.316;
    try {
      const res = await fetch('/api/safety/sos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({ bookingId: tripId, lat, lng }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Failed to dispatch SOS');
      setSosActive(true);
      await loadTelemetry();
    } catch (err: any) {
      setError(err?.message || 'Emergency dispatch error');
    } finally {
      setSosBusy(false);
    }
  }, [apiToken, currentCoords, tripId, loadTelemetry]);

  useEffect(() => {
    if (sosCountdown === null) return;
    if (sosCountdown === 0) {
      setSosCountdown(null);
      dispatchSosNow();
      return;
    }
    const timer = setTimeout(() => {
      setSosCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [sosCountdown, dispatchSosNow]);

  const shareUrl =
    typeof window !== 'undefined' && telemetry?.shareToken
      ? `${window.location.origin}/safety/track/${telemetry.shareToken}`
      : '';

  const handleCopyShareLink = () => {
    if (!shareUrl || !navigator.clipboard) return;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const checkInTypes = new Set((telemetry?.checkIns || []).map((c: any) => c.type));

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6ED]">
      <Header />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-28 space-y-6">
        {!apiToken && (
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
            <span>Sign in to access live Universal Safety GPS monitoring and SOS dispatch.</span>
            <Link
              href={`/login?redirect=${encodeURIComponent(`/trips/${tripId}`)}`}
              className="px-4 py-2 rounded-xl bg-[#123C2D] text-white font-bold"
            >
              Sign In
            </Link>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {sosActive && (
          <div className="p-5 rounded-2xl bg-red-600 text-white shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-white" />
                <h3 className="font-bold text-sm sm:text-base uppercase tracking-wider">
                  EMERGENCY SOS ALERT ACTIVE
                </h3>
              </div>
            </div>
            <p className="text-xs text-red-100">
              Daastaan-e-Pakistan Operations Center and your emergency contact have been alerted via SMS and email with your live coordinates.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href="tel:1422"
                className="px-3 py-1.5 rounded-lg bg-white text-red-700 font-bold text-xs flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5" /> Call Tourist Police (1422)
              </a>
              <a
                href="tel:1122"
                className="px-3 py-1.5 rounded-lg bg-white text-red-700 font-bold text-xs flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5" /> Call Rescue 1122
              </a>
            </div>
          </div>
        )}

        {sosCountdown !== null && (
          <div className="p-5 rounded-2xl bg-amber-50 border-2 border-red-500 text-center space-y-3">
            <p className="font-bold text-red-700 text-sm">
              Dispatching Emergency SOS Alert in {sosCountdown}s...
            </p>
            <button
              type="button"
              onClick={() => setSosCountdown(null)}
              className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold cursor-pointer"
            >
              Cancel SOS Countdown
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                {telemetry?.status || (loading ? 'Loading...' : 'ACTIVE')}
              </span>
              <span className="text-xs font-mono font-bold text-[#B99550]">{tripId}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
              Active Trip &amp; Universal Safety Monitor
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              {telemetry?.package?.title || 'Guided Experience'} •{' '}
              {telemetry?.package?.city?.name || 'Pakistan'}
            </p>
          </div>

          {!sosActive && sosCountdown === null && apiToken && (
            <button
              type="button"
              disabled={sosBusy}
              onClick={() => setSosCountdown(5)}
              className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-white" />
              <span>SOS Emergency Panic</span>
            </button>
          )}
        </div>

        {/* 3-Step Guide Check-In Progress */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-xs space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
            <Navigation className="w-4 h-4 text-[#B99550]" />
            <span>Guide Operational Check-Ins</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              { type: 'TRIP_START', label: 'Trip Start' },
              { type: 'PICKUP_DONE', label: 'Pickup & Rendezvous' },
              { type: 'TRIP_COMPLETE', label: 'Trip Complete' },
            ].map((step) => {
              const done = checkInTypes.has(step.type);
              return (
                <div
                  key={step.type}
                  className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                    done
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-gray-200 bg-gray-50/50 text-gray-500'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      done ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {done ? '✓' : '•'}
                  </span>
                  <span className="font-bold">{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live GPS Telemetry & Share Token */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-emerald-600" /> Live Web GPS Telemetry
              </h3>
              <button
                type="button"
                onClick={() => setGpsTrackingActive((p) => !p)}
                className="px-2.5 py-1 rounded-full bg-gray-100 font-bold text-[10px] cursor-pointer"
              >
                {gpsTrackingActive ? 'Pause GPS' : 'Resume GPS'}
              </button>
            </div>
            {currentCoords ? (
              <div className="space-y-2">
                <div className="p-3 bg-gray-50 rounded-xl font-mono text-[#123C2D] font-bold flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#B99550]" />
                  <span>
                    {currentCoords.lat}, {currentCoords.lng} (±{currentCoords.accuracy}m)
                  </span>
                </div>
                <p className="text-[11px] text-gray-500">
                  Last update: {currentCoords.lastUpdated}
                </p>
              </div>
            ) : (
              <p className="text-gray-400">Waiting for browser GPS coordinate lock...</p>
            )}
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-xs space-y-4">
            <h3 className="font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
              <Share2 className="w-4 h-4 text-[#B99550]" /> Share Live Link with Family
            </h3>
            <p className="text-gray-500">
              Your nominated contact can track live coordinates &amp; check-ins without needing a password:
            </p>
            <div className="flex gap-2">
              <input
                readOnly
                value={shareUrl || 'Sign in to generate signed tracking link'}
                className="flex-1 text-[11px] font-mono bg-gray-50 border border-gray-200 rounded-lg px-3 py-2"
              />
              <button
                type="button"
                disabled={!shareUrl}
                onClick={handleCopyShareLink}
                className="px-3 py-2 rounded-lg bg-[#123C2D] text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {telemetry?.status === 'COMPLETED' && (
              <Link
                href={`/trips/${tripId}/review`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#123C2D] underline"
              >
                <ShieldCheck className="w-4 h-4 text-[#B99550]" /> Trip Completed — Submit Verified Review
              </Link>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
