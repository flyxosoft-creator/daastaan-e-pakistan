'use client';

import React from 'react';
import { ShieldCheck, Lock, Globe, CreditCard, Bell } from 'lucide-react';

export default function AdminSettingsPage() {
  const securityControls = [
    {
      icon: Lock,
      title: 'AES-256-GCM Encryption at Rest',
      desc: 'Customer emergency contacts and national guide CNIC numbers are encrypted using validated 256-bit keys prior to database storage.',
    },
    {
      icon: ShieldCheck,
      title: 'Role-Based Admin Guard & Audit Trail',
      desc: 'All administrative mutations verify HMAC-signed JWT admin credentials and record immutable audit log entries.',
    },
    {
      icon: CreditCard,
      title: 'Server-Authoritative Pricing & Webhook HMACs',
      desc: 'Stripe webhook signatures (stripe-signature) and Safepay callbacks (x-sfpy-signature) are cryptographically verified before confirming trips.',
    },
    {
      icon: Bell,
      title: 'Real-Time Resend & Twilio Safety Dispatch',
      desc: 'Booking confirmations, guide assignments, review moderation updates, and SOS GPS alerts dispatch via Resend & Twilio.',
    },
    {
      icon: Globe,
      title: 'Multi-Currency FX Normalization',
      desc: 'Base prices are stored in PKR paisa with minor-unit conversion for USD and GBP international checkouts.',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
          Platform Security &amp; Operations Settings
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Overview of enforced production security controls, gateway integrations &amp; dispatch pipelines
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {securityControls.map((item) => (
          <div
            key={item.title}
            className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex items-start gap-4"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FAF6ED] border border-[#E8DFD0] flex items-center justify-center shrink-0">
              <item.icon className="w-5 h-5 text-[#123C2D]" />
            </div>
            <div>
              <h2 className="font-serif text-base font-bold text-[#123C2D]">
                {item.title}
              </h2>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
