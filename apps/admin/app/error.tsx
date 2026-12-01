'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[Daastaan Admin ErrorBoundary]', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FAF6ED] flex items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full bg-white rounded-2xl p-8 border border-[#B99550]/30 shadow-xl text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-[#123C2D]">
          Admin Console Error
        </h1>
        <p className="text-xs text-gray-600">
          An unexpected UI error occurred. Please retry or return to the Operations Dashboard.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#123C2D] text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Retry</span>
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-700"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
