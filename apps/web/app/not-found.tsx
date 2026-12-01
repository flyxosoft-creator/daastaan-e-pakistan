import Link from 'next/link';
import { Compass, Home } from 'lucide-react';

export default function WebNotFound() {
  return (
    <div className="min-h-screen bg-[#FAF6ED] bg-tech-grid flex items-center justify-center p-6 font-sans">
      <div className="max-w-lg w-full bg-white rounded-3xl p-8 sm:p-10 border border-[#B99550]/30 shadow-xl text-center space-y-5">
        <span className="inline-block px-3 py-1 rounded-full bg-[#123C2D]/10 text-[#123C2D] text-[11px] font-bold uppercase tracking-widest">
          404 • Route Not Found
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#123C2D]">
          This Trail Leads Off the Map
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
          The destination or story you are looking for may have moved or is not yet open to travellers.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold hover:bg-[#1a5540] transition"
          >
            <Compass className="w-4 h-4 text-[#B99550]" />
            <span>Explore Tours</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
          >
            <Home className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
