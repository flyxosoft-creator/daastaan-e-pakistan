'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ShieldCheck, AlertTriangle, MapPin, Navigation, RefreshCw } from 'lucide-react';

export default function PublicSafetyTrackingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const resolved = use(params);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadTracking = useCallback(async () => {
    try {
      const res = await fetch(`/api/safety/track/${encodeURIComponent(resolved.token)}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Tracking link expired or invalid');
      setData(json);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load tracking telemetry');
    } finally {
      setLoading(false);
    }
  }, [resolved.token]);

  useEffect(() => {
    loadTracking();
    const timer = setInterval(loadTracking, 30_000);
    return () => clearInterval(timer);
  }, [loadTracking]);

  const latestLoc = data?.locationUpdates?.[0];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6ED]">
      <Header />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-28 space-y-6">
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#B99550]/30 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Universal Safety Live Share
            </span>
            <button
              type="button"
              onClick={loadTracking}
              className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {error ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          ) : data ? (
            <div className="space-y-5 text-xs">
              <div>
                <h1 className="font-serif text-2xl font-bold text-[#123C2D]">
                  {data.packageTitle || 'Active Experience'}
                </h1>
                <p className="text-gray-500 mt-1">
                  Destination: {data.city || 'Pakistan'} • Guide: {data.guide?.name || 'Verified Guide'} • Status:{' '}
                  <strong>{data.status}</strong>
                </p>
              </div>

              {Array.isArray(data.activeSosEvents) && data.activeSosEvents.length > 0 && (
                <div className="p-4 rounded-xl bg-red-600 text-white flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="font-bold">EMERGENCY SOS TRIGGERED</p>
                    <p className="text-[11px] text-red-100">
                      Operations Hub &amp; authorities have been alerted.
                    </p>
                  </div>
                </div>
              )}

              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                <span className="font-bold uppercase text-[10px] text-gray-500 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#B99550]" /> Latest Telemetry Ping
                </span>
                {latestLoc ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#123C2D]">
                        {latestLoc.lat.toFixed(5)}, {latestLoc.lng.toFixed(5)}
                      </span>
                      <a
                        href={`https://maps.google.com/?q=${latestLoc.lat},${latestLoc.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#123C2D] text-white font-bold"
                      >
                        Open Map Pin
                      </a>
                    </div>
                    <div className="rounded-xl overflow-hidden border border-gray-200 h-56 bg-white">
                      <iframe
                        title="Live Traveller GPS Location"
                        className="w-full h-full border-0"
                        loading="lazy"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${latestLoc.lng - 0.012},${latestLoc.lat - 0.008},${latestLoc.lng + 0.012},${latestLoc.lat + 0.008}&layer=mapnik&marker=${latestLoc.lat},${latestLoc.lng}`}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-gray-400">No GPS coordinates transmitted yet.</p>
                )}
              </div>

              <div className="space-y-2">
                <span className="font-bold uppercase text-[10px] text-gray-500 flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5 text-[#B99550]" /> Guide Check-In Timeline
                </span>
                {(data.checkIns || []).length > 0 ? (
                  <div className="space-y-2">
                    {data.checkIns.map((c: any) => (
                      <div
                        key={c.id}
                        className="flex justify-between p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200"
                      >
                        <span className="font-bold text-emerald-900">{c.type}</span>
                        <span className="text-gray-500">
                          {new Date(c.completedAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400">Awaiting initial guide check-in.</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-gray-500">Verifying encrypted telemetry link...</p>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
