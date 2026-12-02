'use client';

import React, { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushPreferencesCard() {
  const { apiToken } = useAuth();
  const [subscribed, setSubscribed] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [prefs, setPrefs] = useState({
    bookingUpdates: true,
    safetyAlerts: true,
    promoAlerts: false,
  });
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/notifications/push?mode=public-key', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.configured === false) setConfigured(false);
      })
      .catch(() => {});

    if (!apiToken) return;
    fetch('/api/notifications/push', {
      headers: { Authorization: `Bearer ${apiToken}` },
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setSubscribed(Boolean(data.subscribed));
          if (data.preferences) setPrefs(data.preferences);
        }
      })
      .catch(() => {});
  }, [apiToken]);

  const handleEnablePush = async () => {
    if (!apiToken) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('Browser push notifications are not supported on this device.');
      }

      const keyRes = await fetch('/api/notifications/push?mode=public-key', {
        cache: 'no-store',
      });
      const keyJson = await keyRes.json().catch(() => ({}));
      if (!keyJson?.publicKey) {
        throw new Error('VAPID public key is not configured on the server yet.');
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error('Notification permission denied in browser settings.');
      }

      const reg = await navigator.serviceWorker.register('/push-sw.js');
      const pushSub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
      });

      const subJson = pushSub.toJSON();
      const saveRes = await fetch('/api/notifications/push?action=subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({ subscription: subJson, preferences: prefs }),
      });
      if (!saveRes.ok) {
        const j = await saveRes.json().catch(() => ({}));
        throw new Error(j?.message || 'Failed to save Web Push subscription');
      }

      setSubscribed(true);
      setStatusMsg('Web Push alerts enabled for booking and safety updates.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to enable Web Push alerts');
    } finally {
      setBusy(false);
    }
  };

  const handleDisablePush = async () => {
    if (!apiToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await fetch('/api/notifications/push?action=unsubscribe', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      setSubscribed(false);
      setStatusMsg('Web Push notifications disabled.');
    } catch {
      setErrorMsg('Failed to disable Web Push notifications.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl backdrop-blur-md bg-stone-50/90 border border-stone-200/70 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h4 className="font-serif font-bold text-base text-[#123C2D] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#B99550]" /> Web Push &amp; Safety Notifications
          </h4>
          <p className="text-xs text-stone-500">
            Receive real-time guide check-in alerts, SOS updates, and itinerary reminders.
          </p>
        </div>

        {subscribed ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleDisablePush}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700 cursor-pointer"
          >
            <BellOff className="w-3.5 h-3.5" /> Disable Alerts
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || !configured}
            onClick={handleEnablePush}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#123C2D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Bell className="w-3.5 h-3.5 text-[#B99550]" />
            {configured ? 'Enable Web Push' : 'VAPID Key Unset'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        {[
          { key: 'bookingUpdates', label: 'Booking & Itinerary Updates' },
          { key: 'safetyAlerts', label: 'Universal Safety & Check-Ins' },
          { key: 'promoAlerts', label: 'Seasonal Stories & Promos' },
        ].map(({ key, label }) => (
          <label
            key={key}
            className="flex items-center justify-between p-3 rounded-xl bg-white border border-stone-200 cursor-pointer"
          >
            <span className="font-medium text-stone-700">{label}</span>
            <input
              type="checkbox"
              checked={prefs[key as keyof typeof prefs]}
              onChange={(e) =>
                setPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
              }
              className="rounded text-[#123C2D] focus:ring-[#B99550]"
            />
          </label>
        ))}
      </div>

      {statusMsg && (
        <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" /> {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs text-red-600 font-semibold flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5" /> {errorMsg}
        </p>
      )}
    </div>
  );
}
