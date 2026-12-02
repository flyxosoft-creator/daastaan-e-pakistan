'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ChevronDown, HelpCircle, ShieldCheck } from 'lucide-react';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const DEFAULT_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Safety & Vetting',
    question: 'How are Daastaan-e-Pakistan guides vetted?',
    answer:
      'Every storyteller passes CNIC identity verification (encrypted with AES-256 at rest), police character clearance, language fluency screening, and live 3-step check-in protocols.',
  },
  {
    id: 'faq-2',
    category: 'Bookings & Cancellations',
    question: 'What is your cancellation and refund policy?',
    answer:
      'All experiences include a 100% full refund when cancelled up to 48 hours prior to tour departure.',
  },
  {
    id: 'faq-3',
    category: 'Payments',
    question: 'Which currencies and payment methods are accepted?',
    answer:
      'Overseas visitors can pay securely in USD or GBP via Stripe 3D-Secure cards, while domestic travellers can pay in PKR via Safepay (JazzCash, Easypaisa, local Visa/Mastercard).',
  },
];

export default function FaqPage() {
  const [faqs, setFaqs] = useState<FaqItem[]>(DEFAULT_FAQS);
  const [openId, setOpenId] = useState<string>('faq-1');

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl) return;
    fetch(`${apiUrl}/content/faq`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setFaqs(list);
          setOpenId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-24 space-y-10">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123C2D]/10 text-[#123C2D] text-xs font-bold uppercase tracking-wider">
            <HelpCircle className="w-3.5 h-3.5 text-[#B99550]" /> Frequently Asked Questions
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#123C2D]">
            Everything Before You Travel
          </h1>
          <p className="text-sm text-gray-600 max-w-xl mx-auto">
            Transparent answers on guide background verification, Universal Safety tracking, pricing in PKR/USD/GBP, and cancellations.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#E8DFD0] shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? '' : item.id)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#B99550] block mb-0.5">
                      {item.category}
                    </span>
                    <span className="font-serif text-base font-bold text-[#123C2D]">
                      {item.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#123C2D] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-xs sm:text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-4">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-6 rounded-2xl bg-[#123C2D] text-[#FAF6ED] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-[#B99550] shrink-0" />
            <div>
              <h2 className="font-serif text-lg font-bold">Need Concierge Assistance?</h2>
              <p className="text-xs text-gray-300">
                Our operations desk answers pre-trip and custom group inquiries daily.
              </p>
            </div>
          </div>
          <Link
            href="/contact"
            className="px-5 py-2.5 rounded-xl bg-[#B99550] text-[#123C2D] text-xs font-bold self-start sm:self-auto"
          >
            Contact Operations
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
