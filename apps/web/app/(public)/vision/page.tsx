import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Compass, Heart, ShieldCheck, Users } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Vision & Mission',
  description:
    'Our vision, mission, and six core values guiding responsible community-led tourism across Pakistan.',
};

const CORE_VALUES = [
  { title: 'Authenticity', desc: 'Real places, real people, real stories—never staged tourist theatre.' },
  { title: 'Trust Through Verification', desc: 'Every storyteller vetted with CNIC and police clearance; every published review from a verified completed trip.' },
  { title: 'Responsible Tourism', desc: 'Economic value flows directly to local historians, families, and craftsmen.' },
  { title: 'Cultural Respect', desc: 'Regions, faiths, and heritage represented with care and accuracy.' },
  { title: 'Safety & Inclusion', desc: 'Universal Safety Layer engineered so every traveller—especially solo women—feels protected and welcomed.' },
  { title: 'Digital-First Experience', desc: 'No bank-transfer screenshots or ad-hoc confusion—one accountable marketplace.' },
];

export default function VisionPage() {
  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-28 flex-1 w-full space-y-10">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#123C2D]/5 border border-[#123C2D]/10 text-[#123C2D] text-xs font-semibold">
            <Compass className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Vision, Mission &amp; Values</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#123C2D]">
            Making Pakistan Discoverable Through Its People
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-8 border border-[#B99550]/30 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-[#123C2D] font-serif text-2xl font-bold">
              <Heart className="w-5 h-5 text-[#B99550]" />
              <h2>Our Vision</h2>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">
              To make Pakistan a destination that the world can discover, understand, and appreciate through authentic travel experiences and meaningful connections with its people—where communities across all provinces build sustainable livelihoods through responsible tourism.
            </p>
          </div>
          <div className="bg-[#123C2D] text-[#FAF6ED] rounded-3xl p-8 shadow-md space-y-3">
            <div className="flex items-center gap-2 font-serif text-2xl font-bold text-[#E5B558]">
              <Users className="w-5 h-5" />
              <h2>Our Mission</h2>
            </div>
            <p className="text-sm text-white/85 leading-relaxed">
              To develop a central trusted digital platform connecting travellers with verified local guides across Pakistan, making it effortless to explore Pakistan&apos;s history, food, traditions, and natural beauty with transparent digital booking and safety assurance.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CORE_VALUES.map((v) => (
            <div key={v.title} className="bg-white rounded-2xl p-6 border border-gray-200 space-y-2">
              <div className="flex items-center gap-2 font-serif text-lg font-bold text-[#123C2D]">
                <ShieldCheck className="w-4 h-4 text-[#B99550]" />
                <h3>{v.title}</h3>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>

        <div className="text-center pt-2">
          <Link
            href="/explore"
            className="inline-block px-6 py-3 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold hover:bg-[#1a5540] transition"
          >
            Explore Verified Tours
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
