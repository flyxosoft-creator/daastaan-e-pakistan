'use client';

import React, { useState } from 'react';
import {
  Check,
  ShieldCheck,
  CreditCard,
  Tag,
  MapPin,
  PhoneCall,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { formatPrice } from '@/lib/currency';
import { StripeEmbeddedForm } from '@/components/booking/stripe-embedded-form';

interface StepReviewPaymentProps {
  packageTitle: string;
  cityName: string;
  selectedDate: string;
  startDate: string;
  endDate: string;
  selectedTimeSlot: string;
  partySize: number;
  guideName: string;
  basePricePkr: number;
  selectedAddOns: { id: string; name: string; pricePkr: number }[];
  safetyLayerActive: boolean;
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
    email: string;
  };
  onChangeEmergencyContact: (contact: any) => void;
  pickupLocation: string;
  onChangePickupLocation: (val: string) => void;
  specialRequests: string;
  onChangeSpecialRequests: (val: string) => void;
  promoCode: string;
  onApplyPromoCode: (code: string) => Promise<void>;
  promoDiscountPkr: number;
  promoError?: string | null;
  walletCreditPkr?: number;
  applyWalletCredit?: boolean;
  onToggleWalletCredit?: (apply: boolean) => void;
  hasHotelPickup: boolean;
  acceptTerms: boolean;
  onToggleAcceptTerms: (accepted: boolean) => void;
  currency: 'USD' | 'GBP';
  onChangeCurrency: (curr: 'USD' | 'GBP') => void;
  selectedGateway: 'STRIPE' | 'SAFEPAY';
  onChangeGateway: (gw: 'STRIPE' | 'SAFEPAY') => void;
  onCompleteBooking: () => Promise<void>;
  createdBooking: {
    id: string;
    chargedAmount: number;
    currency: 'USD' | 'GBP';
  } | null;
  loading: boolean;
}

export function StepReviewPayment({
  packageTitle,
  partySize,
  basePricePkr,
  selectedAddOns,
  safetyLayerActive,
  emergencyContact,
  onChangeEmergencyContact,
  pickupLocation,
  onChangePickupLocation,
  specialRequests,
  onChangeSpecialRequests,
  promoCode,
  onApplyPromoCode,
  promoDiscountPkr,
  promoError,
  walletCreditPkr = 0,
  applyWalletCredit = false,
  onToggleWalletCredit,
  hasHotelPickup,
  acceptTerms,
  onToggleAcceptTerms,
  currency,
  onChangeCurrency,
  selectedGateway,
  onChangeGateway,
  onCompleteBooking,
  createdBooking,
  loading,
}: StepReviewPaymentProps) {
  const [promoInput, setPromoInput] = useState(promoCode);
  const [promoLoading, setPromoLoading] = useState(false);

  const subtotalPkr =
    basePricePkr * partySize +
    selectedAddOns.reduce((acc, a) => acc + a.pricePkr, 0);

  const afterPromo = Math.max(0, subtotalPkr - promoDiscountPkr);
  const walletAppliedPkr = applyWalletCredit ? Math.min(walletCreditPkr, afterPromo) : 0;
  const totalPkr = Math.max(0, afterPromo - walletAppliedPkr);

  const handlePromoClick = async () => {
    setPromoLoading(true);
    try {
      await onApplyPromoCode(promoInput);
    } finally {
      setPromoLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#123C2D]">
          Step 4: Review, Details &amp; Secure Payment
        </h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">
          Verify emergency contacts, apply promo codes, and create your confirmed reservation.
        </p>
      </div>

      {safetyLayerActive && (
        <div className="bg-white rounded-2xl p-6 border-2 border-[#B99550]/30 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-[#B99550]" />
            <h3 className="font-serif text-base font-bold text-[#123C2D]">
              Nominated Emergency Contact (Required for Universal Safety)
            </h3>
          </div>
          <p className="text-xs text-gray-500">
            We will SMS this contact your live GPS tracking link when the tour begins. Stored with AES-256 encryption.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                Contact Full Name *
              </label>
              <input
                type="text"
                required
                value={emergencyContact.name}
                onChange={(e) =>
                  onChangeEmergencyContact({ ...emergencyContact, name: e.target.value })
                }
                placeholder="e.g. Farhan Tariq"
                className="mt-1 w-full text-xs border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:border-[#B99550]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                Relationship *
              </label>
              <input
                type="text"
                required
                value={emergencyContact.relationship}
                onChange={(e) =>
                  onChangeEmergencyContact({
                    ...emergencyContact,
                    relationship: e.target.value,
                  })
                }
                placeholder="e.g. Spouse, Sibling, Friend"
                className="mt-1 w-full text-xs border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:border-[#B99550]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                WhatsApp / Phone Number *
              </label>
              <input
                type="tel"
                required
                value={emergencyContact.phone}
                onChange={(e) =>
                  onChangeEmergencyContact({ ...emergencyContact, phone: e.target.value })
                }
                placeholder="+92 300 1234567"
                className="mt-1 w-full text-xs border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:border-[#B99550]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={emergencyContact.email}
                onChange={(e) =>
                  onChangeEmergencyContact({ ...emergencyContact, email: e.target.value })
                }
                placeholder="emergency.contact@example.com"
                className="mt-1 w-full text-xs border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:border-[#B99550]"
              />
            </div>
          </div>
        </div>
      )}

      {hasHotelPickup && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#123C2D] flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Hotel Pickup &amp; Drop-Off Address *</span>
          </label>
          <input
            type="text"
            required
            value={pickupLocation}
            onChange={(e) => onChangePickupLocation(e.target.value)}
            placeholder="e.g. Pearl Continental Hotel, Mall Road, Lahore"
            className="w-full text-xs border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:border-[#B99550]"
          />
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-2">
        <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
          Special Requests or Dietary Requirements (Optional)
        </label>
        <textarea
          rows={2}
          maxLength={500}
          value={specialRequests}
          onChange={(e) => onChangeSpecialRequests(e.target.value)}
          placeholder="Mention dietary preferences, mobility needs, or special notes..."
          className="w-full text-xs border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:border-[#B99550]"
        />
        <div className="text-[10px] text-gray-400 text-right">{specialRequests.length}/500</div>
      </div>

      {/* Live Server-Validated Promo Code Input */}
      <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#B99550]" />
          <span>Have a Promo Code?</span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={promoInput}
            onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
            placeholder="Enter campaign promo code"
            className="w-full text-xs border border-gray-300 rounded-lg px-3 py-2 uppercase font-mono tracking-wider focus:outline-none focus:border-[#B99550]"
          />
          <button
            type="button"
            disabled={promoLoading}
            onClick={handlePromoClick}
            className="px-4 py-2 bg-[#123C2D] text-white text-xs font-bold rounded-lg hover:bg-[#1a5540] transition whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {promoLoading ? 'Checking...' : 'Apply Code'}
          </button>
        </div>
        {promoError && <p className="text-xs text-red-600 font-semibold">{promoError}</p>}
        {promoDiscountPkr > 0 && !promoError && (
          <div className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            <span>Code verified: Saved {formatPrice(promoDiscountPkr, currency)}!</span>
          </div>
        )}

        {walletCreditPkr > 0 && onToggleWalletCredit && (
          <label className="mt-2 pt-3 border-t border-gray-100 flex items-center justify-between cursor-pointer text-xs">
            <span className="font-semibold text-[#123C2D]">
              Apply Referral Wallet Credit ({formatPrice(walletCreditPkr, currency)} available)
            </span>
            <input
              type="checkbox"
              checked={applyWalletCredit}
              onChange={(e) => onToggleWalletCredit(e.target.checked)}
              className="rounded text-[#123C2D] focus:ring-[#B99550]"
            />
          </label>
        )}
      </div>

      {/* Gateway & Currency */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Select Payment Method</span>
          </label>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-500 font-semibold">Currency:</span>
            <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50">
              <button
                type="button"
                onClick={() => onChangeCurrency('USD')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${
                  currency === 'USD'
                    ? 'bg-[#123C2D] text-white shadow-xs'
                    : 'text-gray-600 hover:text-[#123C2D]'
                }`}
              >
                USD ($)
              </button>
              <button
                type="button"
                onClick={() => onChangeCurrency('GBP')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${
                  currency === 'GBP'
                    ? 'bg-[#123C2D] text-white shadow-xs'
                    : 'text-gray-600 hover:text-[#123C2D]'
                }`}
              >
                GBP (£)
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            onClick={() => onChangeGateway('SAFEPAY')}
            className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${
              selectedGateway === 'SAFEPAY'
                ? 'border-[#123C2D] bg-[#123C2D]/5 shadow-md'
                : 'border-gray-200 bg-white hover:border-[#B99550]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-[#123C2D]">
                Safepay (Pakistan Local PKR)
              </span>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                  selectedGateway === 'SAFEPAY'
                    ? 'border-[#123C2D] bg-[#123C2D] text-white'
                    : 'border-gray-300'
                }`}
              >
                {selectedGateway === 'SAFEPAY' && <Check className="w-2.5 h-2.5 text-white" />}
              </div>
            </div>
            <p className="text-[11px] text-gray-500 mt-1 leading-snug">
              JazzCash, Easypaisa, Pakistani Visa/Mastercard &amp; 1Link transfer.
            </p>
          </div>

          <div
            onClick={() => onChangeGateway('STRIPE')}
            className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${
              selectedGateway === 'STRIPE'
                ? 'border-[#123C2D] bg-[#123C2D]/5 shadow-md'
                : 'border-gray-200 bg-white hover:border-[#B99550]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-[#123C2D]">
                Stripe (International Cards)
              </span>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                  selectedGateway === 'STRIPE'
                    ? 'border-[#123C2D] bg-[#123C2D] text-white'
                    : 'border-gray-300'
                }`}
              >
                {selectedGateway === 'STRIPE' && <Check className="w-2.5 h-2.5 text-white" />}
              </div>
            </div>
            <p className="text-[11px] text-gray-500 mt-1 leading-snug">
              Instant 3D-Secure checkout in USD/GBP for overseas visitors.
            </p>
          </div>
        </div>

        {/* Embedded Stripe Checkout renders once server-authoritative booking & 15-min slot hold are created */}
        {selectedGateway === 'STRIPE' && createdBooking && (
          <div className="p-5 rounded-2xl bg-white border border-[#B99550]/40 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#B99550]" />
                <span>
                  Secure Stripe Checkout (Reservation #{createdBooking.id.slice(0, 10)})
                </span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                15-Min Slot Hold Active
              </span>
            </div>

            <StripeEmbeddedForm
              key={createdBooking.id}
              bookingId={createdBooking.id}
              amountMinorUnits={createdBooking.chargedAmount}
              currency={createdBooking.currency}
              packageTitle={packageTitle}
              partySize={partySize}
            />
          </div>
        )}
      </div>

      {/* Terms */}
      <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            required
            checked={acceptTerms}
            onChange={(e) => onToggleAcceptTerms(e.target.checked)}
            className="rounded text-[#123C2D] focus:ring-[#B99550] mt-0.5"
          />
          <span className="text-xs text-gray-700 leading-relaxed">
            I agree to the Daastaan-e-Pakistan Terms of Service, Cancellation Policy (100% refund up to 48 hours before tour start), and Code of Conduct.
          </span>
        </label>
      </div>

      {!createdBooking && (
        <button
          type="button"
          disabled={loading || !acceptTerms}
          onClick={onCompleteBooking}
          className="w-full py-4 px-6 bg-[#B99550] hover:bg-[#c9a65f] text-[#123C2D] font-bold text-base rounded-2xl flex items-center justify-center gap-2 shadow-xl hover:shadow-2xl transition-all disabled:opacity-50 cursor-pointer"
        >
          <span>
            {loading
              ? 'Locking Guide Slot & Creating Reservation...'
              : selectedGateway === 'SAFEPAY'
                ? `Lock Slot & Pay via Safepay (${formatPrice(totalPkr, currency)})`
                : `Lock Slot & Proceed to Stripe Card Checkout (${formatPrice(totalPkr, currency)})`}
          </span>
          <ArrowRight className="w-5 h-5" />
        </button>
      )}

      <div className="text-center text-xs text-gray-500 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-600" />
        <span>Server-verified pricing &amp; 15-minute atomic slot hold</span>
      </div>
    </div>
  );
}
