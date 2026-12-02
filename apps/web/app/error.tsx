'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { reportWebError } from '@/lib/observability';

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void reportWebError(error, { digest: error?.digest });
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FAF6ED] flex items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full bg-white rounded-2xl border border-[#E8DFD0] p-8 text-center space-y-4 shadow-md">
        <h1 className="font-serif text-2xl font-bold text-[#123C2D]">
          Something went unexpectedly wrong
        </h1>
        <p className="text-xs text-gray-600">
          Our engineering team has been alerted. Please try reloading or return home.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-[#123C2D] text-white text-xs font-bold cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-700"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
