import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Sparkles, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Our Story',
  description:
    'The founding story of Daastaan-e-Pakistan and our mission to transform Pakistan tourism with trust, safety, and storytelling.',
};

export default function StoryPage() {
  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-28 flex-1 w-full space-y-10">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#123C2D]/5 border border-[#123C2D]/10 text-[#123C2D] text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Founder&apos;s Message &amp; Our Story</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#123C2D] leading-tight">
            Replacing Guesswork With Warmth, Verification &amp; Living Stories
          </h1>
        </div>

        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-gray-200 shadow-sm space-y-5 text-sm sm:text-base text-gray-700 leading-relaxed">
          <p>
            Pakistan holds some of the richest hospitality, Mughal architecture, alpine passes, and culinary heritage anywhere on earth. Yet travellers hoping to experience it first-hand historically ran into an informal maze of WhatsApp chats, unclear pricing, and zero institutional accountability.
          </p>
          <p>
            <strong>Daastaan-e-Pakistan</strong> was built so international visitors, overseas Pakistanis reconnecting with their roots, and solo domestic explorers can discover authentic local storytellers, compare curated experiences, book cashlessly, and travel backed by verified safety protocols.
          </p>
          <p>
            Every guide in our network undergoes CNIC verification, police clearance screening, and mandatory operational check-ins—while communities earn fair, predictable income directly from responsible cultural tourism.
          </p>
          <div className="pt-4 flex flex-wrap gap-3">
            <Link
              href="/vision"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold hover:bg-[#1a5540] transition"
            >
              <span>Read Vision &amp; Mission</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#B99550]" />
            </Link>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#123C2D]/20 text-[#123C2D] text-xs font-bold hover:bg-[#FAF6ED] transition"
            >
              <span>Browse Experiences</span>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
