'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function AdminGlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[admin:error]', error?.message, error?.digest);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FAF6ED] flex items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full bg-white rounded-2xl border border-[#E8DFD0] p-8 text-center space-y-4 shadow-md">
        <h1 className="font-serif text-2xl font-bold text-[#123C2D]">
          Admin Console Error
        </h1>
        <p className="text-xs text-gray-600">
          An unexpected error occurred in the operations console.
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
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
