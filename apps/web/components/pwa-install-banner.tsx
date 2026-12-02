'use client';

import React, { useEffect, useState } from 'react';
import { Smartphone, Download, Share } from 'lucide-react';

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIos, setIsIos] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(display-mode: standalone)')?.matches) {
      setInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent || '';
    setIsIos(/iphone|ipad|ipod/i.test(ua) && !(window as any).MSStream);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => setInstalled(true);

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (choice?.outcome === 'accepted') {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#B99550]/30 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3 text-left">
        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5 text-[#B99550]" />
        </div>
        <div>
          <h4 className="font-bold text-xs sm:text-sm text-[#123C2D]">
            Install Daastaan-e-Pakistan to Your Home Screen
          </h4>
          <p className="text-xs text-gray-500">
            {isIos && !deferredPrompt
              ? 'On iOS Safari, tap the Share button below and choose "Add to Home Screen" for offline itineraries & one-tap SOS.'
              : 'Access offline tour itineraries, live GPS safety tracking, and one-touch SOS assistance on trip day.'}
          </p>
        </div>
      </div>

      {deferredPrompt ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold hover:bg-[#1a5540] transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#B99550]" />
          <span>Add App Now</span>
        </button>
      ) : isIos ? (
        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF6ED] border border-[#B99550]/30 text-[#123C2D] text-xs font-bold shrink-0">
          <Share className="w-3.5 h-3.5 text-[#B99550]" />
          <span>Share → Add to Home Screen</span>
        </span>
      ) : null}
    </div>
  );
}
