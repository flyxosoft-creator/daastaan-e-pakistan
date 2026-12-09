'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { StepDateGroup } from '@/components/booking/step-date-group';
import { StepGuideSelect, GuideOption } from '@/components/booking/step-guide-select';
import { StepAddonsSafety, AddOnOption } from '@/components/booking/step-addons-safety';
import { StepReviewPayment } from '@/components/booking/step-review-payment';
import { formatPrice } from '@/lib/currency';
import { useDetectedCurrency } from '@/lib/use-detected-currency';
import { useAuth } from '@/lib/auth-context';
import {
  Calendar,
  Clock,
  Users,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Lock,
  AlertCircle,
} from 'lucide-react';

interface PackageDetail {
  id: string;
  slug: string;
  title: string;
  tier: string;
  durationHours: number | null;
  durationDays: number | null;
  minParty: number;
  maxParty: number;
  basePricePkr: number;
  images: string[];
  city: { id: string; name: string; slug: string };
  addOns: AddOnOption[];
}

export default function BookTourPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resolvedParams = use(params);
  const { user, apiToken, isAuthenticated, addReservation } = useAuth();

  const initialParty = parseInt(searchParams?.get('partySize') || '2', 10);
  const paramStartDate = searchParams?.get('startDate');
  const paramEndDate = searchParams?.get('endDate');
  const explicitCurrencyParam = searchParams?.get('currency');
  const paramCurrency = (explicitCurrencyParam as 'USD' | 'GBP') || 'USD';

  const defaultTomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [pkg, setPkg] = useState<PackageDetail | null>(null);
  const [pkgLoading, setPkgLoading] = useState(true);
  const [pkgError, setPkgError] = useState<string | null>(null);

  const [guides, setGuides] = useState<GuideOption[]>([]);
  const [currentStep, setCurrentStep] = useState(1);

  // Step 1
  const [startDate, setStartDate] = useState(paramStartDate || defaultTomorrow);
  const [endDate, setEndDate] = useState(paramEndDate || paramStartDate || defaultTomorrow);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('09:00 AM');
  const [partySize, setPartySize] = useState(initialParty || 2);

  // Step 2
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [genderPreference, setGenderPreference] = useState<'ANY' | 'FEMALE' | 'MALE'>('ANY');

  // Step 3
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [safetyLayerActive, setSafetyLayerActive] = useState(true);

  // Step 4
  const [emergencyContact, setEmergencyContact] = useState({
    name: '',
    relationship: '',
    phone: '',
    email: '',
  });
  const [pickupLocation, setPickupLocation] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [promoDiscountPkr, setPromoDiscountPkr] = useState(0);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applyWalletCredit, setApplyWalletCredit] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [detectedCurrency, updateDetectedCurrency] = useDetectedCurrency(explicitCurrencyParam);
  const currency: 'USD' | 'GBP' = detectedCurrency === 'GBP' ? 'GBP' : 'USD';
  const setCurrency = (next: 'USD' | 'GBP') => {
    updateDetectedCurrency(next);
  };
  const [gatewayManuallySelected, setGatewayManuallySelected] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState<'STRIPE' | 'SAFEPAY'>(
    explicitCurrencyParam ? 'STRIPE' : detectedCurrency === 'PKR' ? 'SAFEPAY' : 'STRIPE',
  );
  useEffect(() => {
    if (!gatewayManuallySelected && !explicitCurrencyParam) {
      setSelectedGateway(detectedCurrency === 'PKR' ? 'SAFEPAY' : 'STRIPE');
    }
  }, [detectedCurrency, gatewayManuallySelected, explicitCurrencyParam]);
  const [createdBooking, setCreatedBooking] = useState<{
    id: string;
    chargedAmount: number;
    currency: 'USD' | 'GBP';
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);

  const draftStorageKey = `dep_booking_draft_${resolvedParams.slug}`;

  // Restore saved booking draft (e.g. after returning from Sign In / Sign Up)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftStorageKey);
      if (raw) {
        const draft = JSON.parse(raw);
        if (!paramStartDate && draft.startDate) setStartDate(draft.startDate);
        if (!paramEndDate && draft.endDate) setEndDate(draft.endDate);
        if (draft.selectedTimeSlot) setSelectedTimeSlot(draft.selectedTimeSlot);
        if (!searchParams?.get('partySize') && typeof draft.partySize === 'number') {
          setPartySize(draft.partySize);
        }
        if (draft.selectedGuideId !== undefined) setSelectedGuideId(draft.selectedGuideId);
        if (draft.genderPreference) setGenderPreference(draft.genderPreference);
        if (Array.isArray(draft.selectedAddOnIds)) setSelectedAddOnIds(draft.selectedAddOnIds);
        if (typeof draft.safetyLayerActive === 'boolean') setSafetyLayerActive(draft.safetyLayerActive);
        if (draft.emergencyContact) setEmergencyContact(draft.emergencyContact);
        if (typeof draft.pickupLocation === 'string') setPickupLocation(draft.pickupLocation);
        if (typeof draft.specialRequests === 'string') setSpecialRequests(draft.specialRequests);
        if (typeof draft.promoCode === 'string') setPromoCode(draft.promoCode);
        if (
          !paramStartDate &&
          typeof draft.currentStep === 'number' &&
          draft.currentStep >= 1 &&
          draft.currentStep <= 4
        ) {
          setCurrentStep(draft.currentStep);
        }
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setDraftHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStorageKey]);

  // Persist draft automatically so signing in mid-checkout never loses progress
  useEffect(() => {
    if (!draftHydrated) return;
    try {
      sessionStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          currentStep,
          startDate,
          endDate,
          selectedTimeSlot,
          partySize,
          selectedGuideId,
          genderPreference,
          selectedAddOnIds,
          safetyLayerActive,
          emergencyContact,
          pickupLocation,
          specialRequests,
          promoCode,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftHydrated,
    draftStorageKey,
    currentStep,
    startDate,
    endDate,
    selectedTimeSlot,
    partySize,
    selectedGuideId,
    genderPreference,
    selectedAddOnIds,
    safetyLayerActive,
    emergencyContact,
    pickupLocation,
    specialRequests,
    promoCode,
  ]);

  // Load package from live API
  useEffect(() => {
    let cancelled = false;
    setPkgLoading(true);
    setPkgError(null);
    fetch(`/api/packages/${encodeURIComponent(resolvedParams.slug)}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.message || json?.error || 'Package could not be found');
        }
        return json;
      })
      .then((data: PackageDetail) => {
        if (cancelled) return;
        setPkg(data);
        setPartySize((prev) =>
          Math.min(data.maxParty || 8, Math.max(data.minParty || 1, prev)),
        );
      })
      .catch((err: any) => {
        if (!cancelled) setPkgError(err?.message || 'Unable to load tour details');
      })
      .finally(() => {
        if (!cancelled) setPkgLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedParams.slug]);

  // Keep endDate automatically synchronized for fixed-duration tours
  useEffect(() => {
    const fixedDays =
      pkg?.durationDays && pkg.durationDays >= 1
        ? pkg.durationDays
        : pkg?.durationHours
          ? 1
          : null;
    if (!fixedDays || !startDate) return;
    const base = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(base.getTime())) return;
    base.setDate(base.getDate() + (fixedDays - 1));
    setEndDate(base.toISOString().split('T')[0]);
  }, [pkg?.durationDays, pkg?.durationHours, startDate]);

  // Load live available guides whenever package city, startDate, or gender preference changes
  useEffect(() => {
    if (!pkg?.city?.id) return;
    const qs = new URLSearchParams({ cityId: pkg.city.id });
    if (startDate) qs.set('date', startDate);
    if (genderPreference !== 'ANY') qs.set('gender', genderPreference);

    fetch(`/api/guides/available?${qs.toString()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        const mapped: GuideOption[] = (Array.isArray(list) ? list : []).map((g: any) => ({
          id: g.id,
          name: g.name,
          gender: g.gender,
          avatarUrl: g.avatarUrl,
          rating: g.rating || 0,
          reviewCount: g.reviewCount || 0,
          specialities: g.specialities || [],
          languages: g.languages || [],
          bio: g.bio || '',
          isVerified: Boolean(g.isVerified),
        }));
        setGuides(mapped);
      })
      .catch(() => {});
  }, [pkg?.city?.id, startDate, genderPreference]);

  // Pre-fill emergency contact if present in user profile
  useEffect(() => {
    if (user?.emergencyContact && !emergencyContact.name) {
      setEmergencyContact({
        name: user.emergencyContact.name || '',
        relationship: user.emergencyContact.relationship || '',
        phone: user.emergencyContact.phone || '',
        email: user.email || '',
      });
    }
  }, [user, emergencyContact.name]);

  const calcDays = () => {
    if (!startDate || !endDate) return 1;
    const s = new Date(startDate);
    const e = new Date(endDate);
    const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, diff);
  };
  const totalDays = calcDays();

  const packageTitle = pkg?.title || 'Loading Experience...';
  const cityName = pkg?.city?.name || 'Pakistan';
  const basePricePkr = pkg?.basePricePkr || 0;
  const minParty = Math.max(1, pkg?.minParty || 1);
  const maxParty = pkg?.maxParty || 8;
  const fixedDurationDays =
    pkg?.durationDays && pkg.durationDays >= 1
      ? pkg.durationDays
      : pkg?.durationHours
        ? 1
        : null;
  const durationText = pkg?.durationDays
    ? `${pkg.durationDays} ${pkg.durationDays === 1 ? 'Day' : 'Days'}`
    : pkg?.durationHours
      ? `${pkg.durationHours} Hours`
      : 'Flexible';
  const availableAddOns: AddOnOption[] = pkg?.addOns || [];

  const selectedAddOns = availableAddOns.filter((a) => selectedAddOnIds.includes(a.id));
  const hasHotelPickup = selectedAddOns.some((a) =>
    a.name.toLowerCase().includes('pickup'),
  );

  const subtotalPkr =
    basePricePkr * partySize +
    selectedAddOns.reduce((acc, a) => acc + a.pricePkr, 0);
  const afterPromo = Math.max(0, subtotalPkr - promoDiscountPkr);
  const walletAvailablePkr = user?.walletCreditPkr || 0;
  const walletUsedPkr = applyWalletCredit ? Math.min(walletAvailablePkr, afterPromo) : 0;
  const totalPkr = Math.max(0, afterPromo - walletUsedPkr);

  const handleToggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleApplyPromoCode = async (codeInput: string) => {
    const cleaned = codeInput.trim().toUpperCase();
    setPromoCode(cleaned);
    setPromoError(null);
    if (!cleaned) {
      setPromoDiscountPkr(0);
      setAppliedPromoCode(null);
      return;
    }

    try {
      const res = await fetch('/api/promo-codes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleaned,
          amountPkr: subtotalPkr,
          tier: pkg?.tier,
          userId: user?.id,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPromoDiscountPkr(0);
        setAppliedPromoCode(null);
        setPromoError(json?.message || 'Promo code is not valid for this booking.');
        return;
      }
      setPromoDiscountPkr(Number(json.discountPkr) || 0);
      setAppliedPromoCode(json.code || cleaned);
    } catch {
      setPromoDiscountPkr(0);
      setAppliedPromoCode(null);
      setPromoError('Unable to validate promo code right now.');
    }
  };

  const handleNextStep = () => {
    if (currentStep === 1 && (!startDate || !endDate)) {
      setSubmitError('Please choose tour start and end dates.');
      return;
    }
    setSubmitError(null);
    setCurrentStep((prev) => Math.min(4, prev + 1));
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const handlePrevStep = () => {
    setSubmitError(null);
    setCurrentStep((prev) => Math.max(1, prev - 1));
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const handleCompleteBooking = async () => {
    if (!pkg) return;
    setSubmitError(null);

    if (safetyLayerActive && (!emergencyContact.name || !emergencyContact.phone)) {
      setSubmitError(
        'Please fill out your Emergency Contact name and phone number for Universal Safety.',
      );
      return;
    }
    if (hasHotelPickup && !pickupLocation.trim()) {
      setSubmitError('Please provide your hotel pickup address.');
      return;
    }
    if (!acceptTerms) {
      setSubmitError('Please accept the Terms of Service to complete your booking.');
      return;
    }
    if (!isAuthenticated || !apiToken) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/book/${resolvedParams.slug}`)}`);
      return;
    }

    setLoading(true);
    try {
      const bookingRes = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({
          packageId: pkg.id,
          guideId: selectedGuideId || undefined,
          startDate,
          endDate,
          partySize,
          addOnIds: selectedAddOnIds,
          promoCode: appliedPromoCode || undefined,
          applyWalletCredit,
          currency: selectedGateway === 'SAFEPAY' ? 'PKR' : currency,
          gateway: selectedGateway,
          safetyLayerOn: safetyLayerActive,
          pickupLocation: pickupLocation.trim() || undefined,
          specialRequests: specialRequests.trim() || undefined,
        }),
      });

      const booking = await bookingRes.json().catch(() => ({}));
      if (!bookingRes.ok) {
        throw new Error(booking?.message || booking?.error || 'Could not create booking');
      }

      addReservation({
        id: booking.id,
        bookingReference: booking.id,
        packageSlug: resolvedParams.slug,
        packageTitle: booking.package?.title || pkg.title,
        tier: pkg.tier,
        image: pkg.images?.[0] || '/images/packages/lahore/shaam-e-mughal.jpg',
        city: cityName,
        startDate,
        endDate,
        partySize,
        totalPricePkr: booking.totalPkr ?? totalPkr,
        currency,
        status: 'PENDING',
        guide: {
          name: booking.guide?.name || guideDisplayName,
          avatarUrl:
            booking.guide?.avatarUrl ||
            'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=300&auto=format&fit=crop',
          phone: booking.guide?.whatsappNumber || '+92 300 0000000',
          languages: booking.guide?.languages || ['English', 'Urdu'],
          rating: booking.guide?.rating || 4.9,
        },
        meetingPoint: pickupLocation || 'Designated Assembly Point',
        safetyTrackingToken: `token_${booking.id}`,
        hasReviewed: false,
      });

      try {
        sessionStorage.removeItem(draftStorageKey);
      } catch {}

      if (selectedGateway === 'SAFEPAY') {
        const spRes = await fetch('/api/payments/safepay/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bookingId: booking.id }),
        });
        const spJson = await spRes.json().catch(() => ({}));
        if (!spRes.ok || !spJson.checkoutUrl) {
          throw new Error(
            spJson?.message || spJson?.error || 'Safepay initialization failed',
          );
        }
        window.location.href = spJson.checkoutUrl;
        return;
      }

      // Mount Stripe Checkout form for the newly locked booking
      setCreatedBooking({
        id: booking.id,
        chargedAmount: booking.chargedAmount,
        currency: booking.currency === 'GBP' ? 'GBP' : 'USD',
      });
    } catch (err: any) {
      setSubmitError(err?.message || 'Reservation creation failed.');
    } finally {
      setLoading(false);
    }
  };

  const assignedGuideObj = guides.find((g) => g.id === selectedGuideId);
  const guideDisplayName = assignedGuideObj
    ? assignedGuideObj.name
    : 'Best Available Verified Specialist';

  if (pkgLoading) {
    return (
      <div className="min-h-screen bg-[#F7F3E9] flex flex-col font-sans">
        <Header />
        <main className="flex-1 flex items-center justify-center py-36 text-xs text-gray-500">
          Loading live experience details &amp; guide availability...
        </main>
        <Footer />
      </div>
    );
  }

  if (pkgError || !pkg) {
    return (
      <div className="min-h-screen bg-[#F7F3E9] flex flex-col font-sans">
        <Header />
        <main className="flex-1 max-w-xl mx-auto px-4 py-36 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-[#123C2D]">
            Experience Not Found
          </h1>
          <p className="text-xs text-gray-600">{pkgError || 'Requested tour is unavailable.'}</p>
          <Link
            href="/explore"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold"
          >
            Browse Experiences
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F3E9] flex flex-col font-sans">
      <Header />

      <section className="bg-[#123C2D] text-[#F7F3E9] pt-28 pb-8 px-4 border-b border-[#B99550]/20">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs uppercase font-bold text-[#B99550] tracking-wider">
                Experience Reservation Checkout
              </span>
              <h1 className="font-serif text-xl sm:text-3xl font-bold tracking-tight">
                {packageTitle}
              </h1>
            </div>

            <span className="text-xs text-gray-300 flex items-center gap-1.5 self-start sm:self-auto">
              <Lock className="w-3.5 h-3.5 text-[#B99550]" />
              <span>Encrypted Server-Authoritative Checkout</span>
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-2">
            {[
              { num: 1, label: 'Date & Guests' },
              { num: 2, label: 'Guide Choice' },
              { num: 3, label: 'Add-Ons & Safety' },
              { num: 4, label: 'Review & Pay' },
            ].map((s) => {
              const isPast = currentStep > s.num;
              const isCurrent = currentStep === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={!isPast}
                  onClick={() => {
                    if (isPast) setCurrentStep(s.num);
                  }}
                  className={`space-y-1.5 text-left ${isPast ? 'cursor-pointer group' : 'cursor-default'}`}
                >
                  <div
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      isPast || isCurrent ? 'bg-[#B99550]' : 'bg-white/20'
                    }`}
                  />
                  <div className="flex items-center gap-1.5 text-xs">
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        isCurrent
                          ? 'bg-[#B99550] text-[#123C2D]'
                          : isPast
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white/10 text-gray-400'
                      }`}
                    >
                      {isPast ? '✓' : s.num}
                    </span>
                    <span
                      className={`hidden sm:inline font-semibold text-[11px] ${
                        isCurrent
                          ? 'text-[#B99550]'
                          : isPast
                            ? 'text-gray-200 group-hover:text-white'
                            : 'text-gray-300'
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full">
        {!isAuthenticated && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
            <span>
              <strong>Sign in required to complete checkout:</strong> Your dates, guide, and add-on selections are automatically saved while you sign in or create an account.
            </span>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(`/book/${resolvedParams.slug}`)}`}
                className="px-4 py-2 rounded-xl bg-[#123C2D] text-[#FAF6ED] font-bold hover:bg-[#1a5540] transition"
              >
                Sign In
              </Link>
              <Link
                href={`/signup?callbackUrl=${encodeURIComponent(`/book/${resolvedParams.slug}`)}`}
                className="px-4 py-2 rounded-xl bg-white border border-[#123C2D]/30 text-[#123C2D] font-bold hover:bg-amber-100/60 transition"
              >
                Create Account
              </Link>
            </div>
          </div>
        )}

        {submitError && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#B99550]/20 shadow-sm min-h-[480px] flex flex-col justify-between">
              <div>
                {currentStep === 1 && (
                  <StepDateGroup
                    startDate={startDate}
                    onSelectStartDate={setStartDate}
                    endDate={endDate}
                    onSelectEndDate={setEndDate}
                    selectedTimeSlot={selectedTimeSlot}
                    onSelectTimeSlot={setSelectedTimeSlot}
                    partySize={partySize}
                    onSelectPartySize={setPartySize}
                    minParty={minParty}
                    maxParty={maxParty}
                    durationText={durationText}
                    fixedDurationDays={fixedDurationDays}
                  />
                )}

                {currentStep === 2 && (
                  <StepGuideSelect
                    guides={guides}
                    selectedGuideId={selectedGuideId}
                    onSelectGuide={setSelectedGuideId}
                    genderPreference={genderPreference}
                    onChangeGenderPreference={setGenderPreference}
                  />
                )}

                {currentStep === 3 && (
                  <StepAddonsSafety
                    addOns={availableAddOns}
                    selectedAddOnIds={selectedAddOnIds}
                    onToggleAddOn={handleToggleAddOn}
                    safetyLayerActive={safetyLayerActive}
                    onToggleSafetyLayer={setSafetyLayerActive}
                    currency={currency}
                  />
                )}

                {currentStep === 4 && (
                  <StepReviewPayment
                    packageTitle={packageTitle}
                    cityName={cityName}
                    selectedDate={
                      startDate === endDate ? startDate : `${startDate} to ${endDate}`
                    }
                    startDate={startDate}
                    endDate={endDate}
                    selectedTimeSlot={selectedTimeSlot}
                    partySize={partySize}
                    guideName={guideDisplayName}
                    basePricePkr={basePricePkr}
                    selectedAddOns={selectedAddOns}
                    safetyLayerActive={safetyLayerActive}
                    emergencyContact={emergencyContact}
                    onChangeEmergencyContact={setEmergencyContact}
                    pickupLocation={pickupLocation}
                    onChangePickupLocation={setPickupLocation}
                    specialRequests={specialRequests}
                    onChangeSpecialRequests={setSpecialRequests}
                    promoCode={promoCode}
                    onApplyPromoCode={handleApplyPromoCode}
                    promoDiscountPkr={promoDiscountPkr}
                    promoError={promoError}
                    walletCreditPkr={walletAvailablePkr}
                    applyWalletCredit={applyWalletCredit}
                    onToggleWalletCredit={setApplyWalletCredit}
                    hasHotelPickup={hasHotelPickup}
                    acceptTerms={acceptTerms}
                    onToggleAcceptTerms={setAcceptTerms}
                    currency={currency}
                    onChangeCurrency={(next) => {
                      setCurrency(next);
                      setGatewayManuallySelected(true);
                      setSelectedGateway('STRIPE');
                    }}
                    selectedGateway={selectedGateway}
                    onChangeGateway={(gw) => {
                      setGatewayManuallySelected(true);
                      setSelectedGateway(gw);
                      if (gw === 'SAFEPAY') updateDetectedCurrency('PKR');
                    }}
                    onCompleteBooking={handleCompleteBooking}
                    createdBooking={createdBooking}
                    loading={loading}
                  />
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-between">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Previous Step</span>
                  </button>
                ) : (
                  <Link
                    href={`/packages/${resolvedParams.slug}`}
                    className="text-xs font-semibold text-gray-500 hover:text-[#123C2D]"
                  >
                    ← Return to Tour Details
                  </Link>
                )}

                {currentStep < 4 && (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#123C2D] hover:bg-[#1a5540] text-[#F7F3E9] text-xs font-bold shadow-md transition cursor-pointer"
                  >
                    <span>Continue to Step {currentStep + 1}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B99550]" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="sticky top-24 bg-white rounded-2xl p-6 border-2 border-[#B99550]/40 shadow-xl space-y-6">
              <h3 className="font-serif text-lg font-bold text-[#123C2D] pb-3 border-b border-gray-100 flex items-center justify-between">
                <span>Trip Summary</span>
                <span className="text-xs bg-[#B99550]/20 text-[#123C2D] px-2.5 py-0.5 rounded-full font-sans font-bold">
                  {cityName}
                </span>
              </h3>

              <div className="space-y-2.5 text-xs text-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#B99550]" />
                    <span>Tour Dates:</span>
                  </span>
                  <span className="font-bold text-[#123C2D]">
                    {startDate === endDate ? startDate : `${startDate} → ${endDate}`}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#B99550]" />
                    <span>Duration:</span>
                  </span>
                  <span className="font-bold text-[#123C2D]">
                    {totalDays === 1 ? durationText : `${totalDays} Days`}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#B99550]" />
                    <span>Party Size:</span>
                  </span>
                  <span className="font-bold text-[#123C2D]">
                    {partySize} {partySize === 1 ? 'Guest' : 'Guests'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Guide:</span>
                  </span>
                  <span className="font-bold text-[#123C2D] truncate max-w-[150px]">
                    {guideDisplayName}
                  </span>
                </div>
              </div>

              {selectedAddOns.length > 0 && (
                <div className="pt-3 border-t border-gray-100 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    Selected Concierge Add-Ons:
                  </span>
                  {selectedAddOns.map((addon) => (
                    <div
                      key={addon.id}
                      className="flex items-center justify-between text-xs text-gray-700"
                    >
                      <span className="truncate max-w-[180px]">• {addon.name}</span>
                      <span className="font-medium text-[#123C2D]">
                        +{formatPrice(addon.pricePkr, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-gray-100 space-y-2 text-xs">
                <div className="flex justify-between text-gray-600">
                  <span>
                    Tour Base ({partySize} × {formatPrice(basePricePkr, currency)})
                  </span>
                  <span className="font-semibold text-gray-900">
                    {formatPrice(basePricePkr * partySize, currency)}
                  </span>
                </div>

                {selectedAddOns.length > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Add-ons Total</span>
                    <span className="font-semibold text-gray-900">
                      +
                      {formatPrice(
                        selectedAddOns.reduce((acc, a) => acc + a.pricePkr, 0),
                        currency,
                      )}
                    </span>
                  </div>
                )}

                {promoDiscountPkr > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Promo ({appliedPromoCode})</span>
                    <span>-{formatPrice(promoDiscountPkr, currency)}</span>
                  </div>
                )}

                {walletUsedPkr > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Wallet Credit</span>
                    <span>-{formatPrice(walletUsedPkr, currency)}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-gray-200 flex items-baseline justify-between">
                  <span className="font-bold text-sm text-[#123C2D]">Total Due</span>
                  <span className="font-serif text-2xl font-bold text-[#123C2D]">
                    {formatPrice(totalPkr, currency)}
                  </span>
                </div>
              </div>

              <div
                className={`p-3 rounded-xl border flex items-center gap-2 text-xs ${
                  safetyLayerActive
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-gray-50 border-gray-200 text-gray-500'
                }`}
              >
                <ShieldCheck
                  className={`w-4 h-4 ${
                    safetyLayerActive ? 'text-emerald-600' : 'text-gray-400'
                  }`}
                />
                <span className="font-semibold">
                  {safetyLayerActive
                    ? 'Universal Safety & GPS Tracking Active'
                    : 'Safety Layer Disabled'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
