import React from 'react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';

export const metadata = {
  title: 'Privacy Policy — Daastaan-e-Pakistan',
  description: 'Data protection, AES-256 encryption, emergency contact handling, and GDPR compliance.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-24 space-y-6 text-gray-700 text-sm leading-relaxed">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#123C2D]">
          Privacy Policy &amp; Data Security
        </h1>
        <p className="text-xs text-gray-500">Updated November 2026 • GDPR &amp; Personal Data Protection Compliant</p>

        <section className="bg-white rounded-2xl p-6 border border-[#E8DFD0] space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#123C2D]">1. Information We Collect &amp; Encryption</h2>
          <p>
            We collect only the details necessary to coordinate your tour and protect your safety (name, email, phone, and optional dietary/mobility notes). Nominated emergency contacts and national guide CNIC numbers are encrypted at rest using AES-256-GCM before database storage.
          </p>
        </section>

        <section className="bg-white rounded-2xl p-6 border border-[#E8DFD0] space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#123C2D]">2. Live GPS Location &amp; SOS Telemetry</h2>
          <p>
            Web Geolocation coordinates are collected solely during active excursions when Universal Safety tracking is enabled, and shared only via cryptographically signed, expiring tokens with your nominated emergency contact and our operations team.
          </p>
        </section>

        <section className="bg-white rounded-2xl p-6 border border-[#E8DFD0] space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#123C2D]">3. Your Rights</h2>
          <p>
            You may export your profile, update your emergency contact, unsubscribe from newsletter dispatches with one click, or request account deletion at any time via your traveller dashboard.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
