'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { PwaInstallBanner } from '@/components/pwa-install-banner';
import { useAuth } from '@/lib/auth-context';
import {
  CheckCircle2,
  Calendar,
  ShieldCheck,
  MessageCircle,
  Printer,
  FileText,
  Download,
  X,
  BadgeCheck,
  Clock,
} from 'lucide-react';

export default function BookingSuccessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const searchParams = useSearchParams();
  const { apiToken } = useAuth();

  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!apiToken) {
      setLoading(false);
      return;
    }

    fetch(`/api/bookings/${encodeURIComponent(resolvedParams.id)}`, {
      headers: { Authorization: `Bearer ${apiToken}` },
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setBooking(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const handleDownloadPdfReceipt = async () => {
    if (!apiToken) {
      setShowInvoiceModal(true);
      return;
    }
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(resolvedParams.id)}/receipt`, {
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      if (!res.ok) {
        setShowInvoiceModal(true);
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Daastaan-Receipt-${resolvedParams.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {
      setShowInvoiceModal(true);
    }
  };

  return () => {
      cancelled = true;
    };
  }, [resolvedParams.id, apiToken]);

  const tourTitle = booking?.package?.title || 'Curated Daastaan Experience';
  const city = booking?.package?.city?.name || searchParams?.get('city') || 'Pakistan';
  const partySize = booking?.partySize ?? Number(searchParams?.get('party') || 2);
  const currency = booking?.currency || searchParams?.get('currency') || 'USD';
  const startDate = booking?.startDate
    ? String(booking.startDate).split('T')[0]
    : searchParams?.get('startDate') || 'Upcoming';
  const endDate = booking?.endDate ? String(booking.endDate).split('T')[0] : startDate;
  const guideName = booking?.guide?.name || 'Verified Local Storyteller';
  const guidePhone = booking?.guide?.whatsappNumber || 'Dispatched on confirmation';
  const pickupPoint = booking?.pickupLocation || 'Designated City Hub Rendezvous';

  const isPaidConfirmed =
    booking?.status === 'CONFIRMED' ||
    booking?.payment?.status === 'SUCCESS' ||
    searchParams?.get('payment_success') === 'true';

  const formattedTotal = booking
    ? currency === 'PKR'
      ? `₨ ${Math.round((booking.totalPkr || 0) / 100).toLocaleString()}`
      : `${currency === 'GBP' ? '£' : '$'}${((booking.chargedAmount || 0) / 100).toFixed(2)}`
    : 'Verified on Receipt';

  const handleDownloadCalendar = () => {
    const icsData = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Daastaan-e-Pakistan//Tour Booking//EN
BEGIN:VEVENT
SUMMARY:${tourTitle} with Daastaan-e-Pakistan
DESCRIPTION:Guided experience in ${city} with ${guideName}. Booking #${resolvedParams.id}.
LOCATION:${city}, Pakistan
STATUS:${isPaidConfirmed ? 'CONFIRMED' : 'TENTATIVE'}
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Daastaan-Tour-${resolvedParams.id}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPdfReceipt = async () => {
    if (!apiToken) {
      setShowInvoiceModal(true);
      return;
    }
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(resolvedParams.id)}/receipt`, {
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      if (!res.ok) {
        setShowInvoiceModal(true);
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Daastaan-Receipt-${resolvedParams.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {
      setShowInvoiceModal(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F3E9] flex flex-col font-sans">
      <Header />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-32 flex-1 w-full space-y-8">
        <div className="bg-white rounded-3xl p-8 sm:p-12 border-2 border-[#B99550]/40 shadow-xl text-center space-y-6">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto shadow-md ${
              isPaidConfirmed
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {isPaidConfirmed ? (
              <CheckCircle2 className="w-10 h-10" />
            ) : (
              <Clock className="w-10 h-10" />
            )}
          </div>

          <div className="space-y-2">
            <span className="text-xs uppercase font-bold tracking-widest text-[#B99550]">
              {isPaidConfirmed ? 'Reservation Confirmed' : 'Slot Held — Awaiting Confirmation'} • Booking #{resolvedParams.id}
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#123C2D]">
              {isPaidConfirmed
                ? 'Shukriya! Your Journey is Booked'
                : 'Reservation Created — Finalizing Payment'}
            </h1>
            <p className="text-sm text-gray-600 max-w-lg mx-auto leading-relaxed">
              {loading
                ? 'Retrieving your live reservation details...'
                : `${tourTitle} in ${city} (${startDate}) with ${guideName}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowInvoiceModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold hover:bg-[#1a5540] transition shadow-md cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#B99550]" />
              <span>View Official Voucher &amp; Receipt</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdfReceipt}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#123C2D]/30 bg-[#FAF6ED] text-[#123C2D] text-xs font-bold hover:bg-[#F2EAD9] transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#B99550]" />
              <span>Download PDF Receipt</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCalendar}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#B99550]" />
              <span>Add to Calendar (.ICS)</span>
            </button>

            <a
              href={`https://wa.me/${(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '+923324541952').replace(/\D/g, '')}?text=Hello%20Daastaan%20Team!%20Booking%20Ref%20${resolvedParams.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Operations Hub</span>
            </a>
          </div>
        </div>

        {/* Universal Safety Guarantee */}
        <div className="bg-[#123C2D] text-[#F7F3E9] rounded-2xl p-6 sm:p-8 border border-[#B99550]/30 shadow-lg space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#B99550] text-[#123C2D] flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold">
                Universal Safety Protocol {booking?.safetyLayerOn === false ? 'Standby' : 'Activated'}
              </h3>
              <p className="text-xs text-gray-300">
                Your verified storyteller ({guideName}) and live safety tracking link are coordinated via your dashboard.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href={`/trips/${resolvedParams.id}`}
              className="px-4 py-2.5 rounded-xl bg-[#B99550] hover:bg-[#a88440] text-black text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
            >
              <ShieldCheck className="w-4 h-4 text-black" />
              <span>Launch Live Trip &amp; Safety Tracker</span>
            </Link>
            <Link
              href="/dashboard"
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
            >
              View My Reservations
            </Link>
          </div>
        </div>

        <PwaInstallBanner />
      </main>

      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-gray-200 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#B99550]" />
                <h3 className="font-serif text-lg font-bold text-[#123C2D]">
                  Official Booking Voucher &amp; Tax Receipt
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-6 text-xs text-gray-800 border p-6 rounded-xl bg-gray-50/50">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-serif text-xl font-bold text-[#123C2D]">
                    Daastaan-e-Pakistan
                  </div>
                  <div className="text-[11px] text-gray-500">
                    Department of Tourist Services Lic. #DTS-PAK-2026
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-[#123C2D] text-sm">
                    {resolvedParams.id}
                  </div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full mt-1">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>{isPaidConfirmed ? 'PAID & CONFIRMED' : booking?.status || 'HELD'}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-b border-gray-200 py-3">
                <div>
                  <span className="font-bold text-gray-600 block text-[10px] uppercase">
                    Experience
                  </span>
                  <span className="font-bold text-gray-900 text-sm">{tourTitle}</span>
                  <span className="text-gray-500 block">Destination: {city}</span>
                </div>
                <div>
                  <span className="font-bold text-gray-600 block text-[10px] uppercase">
                    Schedule &amp; Guests
                  </span>
                  <span className="font-bold text-gray-900">
                    {startDate} {endDate !== startDate ? `→ ${endDate}` : ''}
                  </span>
                  <span className="text-gray-500 block">Party: {partySize} Guests</span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-bold text-gray-700 uppercase text-[10px] block">
                  Invoice Itemization ({currency})
                </span>
                {Array.isArray(booking?.addOns) &&
                  booking.addOns.map((ba: any) => (
                    <div key={ba.id} className="flex justify-between text-gray-600">
                      <span>Add-on: {ba.addOn?.name || ba.addOnId}</span>
                      <span>₨ {Math.round(ba.pricePkr / 100).toLocaleString()}</span>
                    </div>
                  ))}
                <div className="flex justify-between text-gray-600">
                  <span>Universal GPS Safety Layer</span>
                  <span className="text-emerald-700 font-semibold">INCLUDED</span>
                </div>
                <div className="border-t border-gray-300 pt-2 flex justify-between font-bold text-sm text-[#123C2D]">
                  <span>Total Charged</span>
                  <span>{formattedTotal}</span>
                </div>
              </div>

              <div className="text-[10px] text-gray-500 border-t pt-3 space-y-1">
                <p>• Verified Guide: {guideName} ({guidePhone})</p>
                <p>• Meeting Point: {pickupPoint}</p>
                <p>• Free cancellation policy: 100% refund up to 48 hours prior to start.</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold hover:bg-[#1a5540] transition shadow-md cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#B99550]" />
                <span>Print or Save as PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
