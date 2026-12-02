import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Compass, Sun, ShieldCheck, Wallet, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Pakistan Travel Guide',
  description:
    'Essential packing checklists, seasonal weather windows, cultural etiquette, and city tips for exploring Pakistan.',
};

const GUIDE_SECTIONS = [
  {
    icon: Sun,
    title: 'Best Seasons to Visit',
    points: [
      'Lahore & Punjab: October–March for mild sunny mornings ideal for walking Androon Lahore.',
      'Islamabad & Margalla Hills: February–April and September–November for crisp sunrise hikes.',
      'Northern Valleys (Hunza & Skardu): May–October for open mountain passes and autumn foliage.',
    ],
  },
  {
    icon: Compass,
    title: 'Dress Code & Cultural Etiquette',
    points: [
      'Modest, breathable cotton or linen covering shoulders and knees is appreciated across historic sites.',
      'Women visiting active mosques (Badshahi, Wazir Khan, Faisal Mosque) should bring a light headscarf.',
      'Ask before photographing local residents, particularly families and shopkeepers inside older bazaars.',
    ],
  },
  {
    icon: Wallet,
    title: 'Payments, Cash & Tipping',
    points: [
      'Book your experiences cashlessly in USD, GBP, or PKR on Daastaan before meeting your guide.',
      'Carry small PKR notes (Rs. 100–500) for personal street tea, bazaar souvenirs, and optional gratuity.',
      'Major hotels accept international cards, while local stalls prefer cash.',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Health, SIM Cards & Safety',
    points: [
      'Drink sealed bottled water throughout city walking and food tours.',
      'Airport counters issue fast visitor tourist SIMs with passport + visa-on-arrival.',
      'Keep Daastaan Universal Safety active in your booking dashboard for live GPS sharing and instant SOS.',
    ],
  },
];

export default function TravelGuidePage() {
  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />

      <section className="pt-28 pb-12 px-4 bg-[#FAF6ED] border-b border-[#E8DFD0] bg-tech-grid">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#123C2D]/5 border border-[#123C2D]/10 text-[#123C2D] text-xs font-semibold">
            <Compass className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Field Preparation</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#123C2D]">
            Pakistan Travel Guide &amp; Prep
          </h1>
          <p className="text-sm sm:text-base text-gray-600 max-w-2xl mx-auto">
            Practical preparation advice for international travellers, overseas Pakistanis, and solo explorers visiting Lahore, Islamabad, and beyond.
          </p>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex-1 w-full space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {GUIDE_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.title}
                className="bg-white rounded-3xl p-7 border border-gray-200 shadow-sm space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#123C2D] text-[#E5B558] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-serif text-xl font-bold text-[#123C2D]">
                    {sec.title}
                  </h2>
                </div>
                <ul className="space-y-2.5 text-xs sm:text-sm text-gray-600 leading-relaxed">
                  {sec.points.map((pt) => (
                    <li key={pt} className="flex gap-2">
                      <span className="text-[#B99550] font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="bg-[#123C2D] text-[#FAF6ED] rounded-3xl p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-2xl font-bold">Ready to Explore With Confidence?</h3>
            <p className="text-xs sm:text-sm text-white/75 mt-1">
              Browse vetted experiences across Lahore and Islamabad with guaranteed transparent pricing.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#B99550] text-[#123C2D] text-xs font-bold hover:bg-[#D4AF6E] transition shrink-0"
          >
            <span>Explore Tours</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
