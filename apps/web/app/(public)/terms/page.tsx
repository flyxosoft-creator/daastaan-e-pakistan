import React from 'react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';

export const metadata = {
  title: 'Terms & Conditions — Daastaan-e-Pakistan',
  description: 'Marketplace booking terms, cancellation policy, and traveller code of conduct.',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-24 space-y-6 text-gray-700 text-sm leading-relaxed">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#123C2D]">
          Terms of Service &amp; Cancellation Policy
        </h1>
        <p className="text-xs text-gray-500">Effective Date: November 2026 • Department of Tourist Services Lic. #DTS-PAK-2026</p>

        <section className="bg-white rounded-2xl p-6 border border-[#E8DFD0] space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#123C2D]">1. Reservations &amp; Server-Authoritative Pricing</h2>
          <p>
            All experience prices are anchored in Pakistani Rupees (PKR) and converted cleanly to USD or GBP at checkout. Upon submission, your guide slot is held for 15 minutes while payment is completed via Stripe or Safepay.
          </p>
        </section>

        <section className="bg-white rounded-2xl p-6 border border-[#E8DFD0] space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#123C2D]">2. Cancellations &amp; 100% Refund Guarantee</h2>
          <p>
            Travellers receive a 100% full refund for cancellations requested at least 48 hours prior to the scheduled tour start date. Refunds are issued directly back to the original Stripe card or Safepay account.
          </p>
        </section>

        <section className="bg-white rounded-2xl p-6 border border-[#E8DFD0] space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#123C2D]">3. Universal Safety &amp; Code of Conduct</h2>
          <p>
            Guests and certified guides agree to uphold respectful cultural conduct at religious and heritage sites. Emergency SOS alerts should only be activated during genuine safety incidents; false triggers may incur account review.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
