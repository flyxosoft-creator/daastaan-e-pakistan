'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Compass,
  Clock,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';

interface ItineraryItem {
  id: string;
  timeSlot: string;
  title: string;
  description: string;
}

interface CityOption {
  id: string;
  name: string;
}

const PACKAGE_TIERS = [
  'CULTURAL',
  'FOOD',
  'NATURE',
  'SPIRITUAL',
  'SHOPPING',
  'ARTISAN',
  'PHOTOGRAPHY',
  'COLONIAL',
  'GARDEN',
  'NIGHT_TOUR',
  'SPORTS',
  'FAMILY_LIFESTYLE',
];

export default function NewPackagePage() {
  const router = useRouter();
  const [cities, setCities] = useState<CityOption[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [cityId, setCityId] = useState('');
  const [tier, setTier] = useState('CULTURAL');
  const [durationUnit, setDurationUnit] = useState<'HOURS' | 'DAYS'>('HOURS');
  const [durationValue, setDurationValue] = useState(4);
  const [basePriceRupees, setBasePriceRupees] = useState(5000);
  const [minParty, setMinParty] = useState(1);
  const [maxParty, setMaxParty] = useState(8);
  const [coverImage, setCoverImage] = useState(
    'https://images.unsplash.com/photo-1598890777032-bde835ba27c2?q=80&w=1200&auto=format&fit=crop',
  );
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');

  const [itinerary, setItinerary] = useState<ItineraryItem[]>([
    {
      id: '1',
      timeSlot: '09:00 AM',
      title: 'Heritage Gate Rendezvous',
      description: 'Meet your certified local storyteller at the historic gate.',
    },
  ]);

  const [includedList, setIncludedList] = useState<string[]>([
    'Licensed Department of Tourist Services (DTS) Guide',
    'Universal Safety Live Web GPS Tracking',
  ]);
  const [excludedList, setExcludedList] = useState<string[]>([
    'Personal shopping & souvenirs',
  ]);
  const [newIncluded, setNewIncluded] = useState('');
  const [newExcluded, setNewExcluded] = useState('');

  useEffect(() => {
    fetch('/api/cities', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data?.items || [];
        setCities(list);
        if (list.length > 0 && !cityId) {
          setCityId(list[0].id);
        }
      })
      .catch(() => {});
  }, [cityId]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    setSlug(
      val
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-'),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityId) {
      setError('Please select a destination city hub.');
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        title,
        slug,
        cityId,
        tier,
        durationHours: durationUnit === 'HOURS' ? Number(durationValue) : null,
        durationDays: durationUnit === 'DAYS' ? Number(durationValue) : null,
        minParty: Number(minParty),
        maxParty: Number(maxParty),
        basePricePkr: Math.round(Number(basePriceRupees) * 100),
        description,
        included: includedList,
        excluded: excludedList,
        itinerary: itinerary.map(({ timeSlot, title: t, description: d }) => ({
          timeSlot,
          title: t,
          description: d,
        })),
        images: coverImage ? [coverImage] : [],
        status,
      };

      const res = await fetch('/api/packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || json?.error || 'Failed to create package');
      }
      router.push('/packages');
    } catch (err: any) {
      setError(err?.message || 'Unable to save package');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-5xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <Link
            href="/packages"
            className="p-2 rounded-xl border border-gray-300 hover:bg-gray-100 transition text-gray-700"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl font-bold text-[#123C2D]">
              Create Experience Package
            </h1>
            <p className="text-xs text-gray-500">
              Publish directly to PostgreSQL catalog for live web bookings
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'PUBLISHED')}
            className="text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-[#123C2D]"
          >
            <option value="PUBLISHED">Publish Immediately</option>
            <option value="DRAFT">Save as Draft</option>
          </select>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#123C2D] text-[#FAF6ED] text-xs font-bold rounded-xl hover:bg-[#1a5540] transition shadow-md cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4 text-[#B99550]" />
            <span>{submitting ? 'Saving...' : 'Create Package'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <Compass className="w-5 h-5 text-[#B99550]" />
          <h2 className="font-serif text-lg font-bold text-[#123C2D]">Core Package Details</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Experience Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Walled City Heritage Walk"
              className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50 focus:bg-white focus:outline-none focus:border-[#B99550]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
              URL Slug *
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="w-full text-xs font-mono border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50 focus:bg-white focus:outline-none focus:border-[#B99550]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
              City Hub *
            </label>
            <select
              value={cityId}
              onChange={(e) => setCityId(e.target.value)}
              required
              className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50 focus:bg-white focus:outline-none focus:border-[#B99550]"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Experience Tier *
            </label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50 focus:bg-white focus:outline-none focus:border-[#B99550]"
            >
              {PACKAGE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Base Price per Guest (PKR) *
            </label>
            <input
              type="number"
              required
              min={100}
              value={basePriceRupees}
              onChange={(e) => setBasePriceRupees(Number(e.target.value))}
              className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50 focus:bg-white focus:outline-none focus:border-[#B99550]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Duration
              </label>
              <input
                type="number"
                min={1}
                value={durationValue}
                onChange={(e) => setDurationValue(Number(e.target.value))}
                className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Unit
              </label>
              <select
                value={durationUnit}
                onChange={(e) => setDurationUnit(e.target.value as 'HOURS' | 'DAYS')}
                className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
              >
                <option value="HOURS">Hours</option>
                <option value="DAYS">Days</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Min Party
              </label>
              <input
                type="number"
                min={1}
                value={minParty}
                onChange={(e) => setMinParty(Number(e.target.value))}
                className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Max Party
              </label>
              <input
                type="number"
                min={1}
                value={maxParty}
                onChange={(e) => setMaxParty(Number(e.target.value))}
                className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
              />
            </div>
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Cover Image URL
            </label>
            <input
              type="url"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Narrative Description *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a vivid cultural and logistical summary for travellers..."
              className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50 focus:bg-white focus:outline-none focus:border-[#B99550]"
            />
          </div>
        </div>
      </div>

      {/* Itinerary Stops */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#B99550]" />
            <h2 className="font-serif text-lg font-bold text-[#123C2D]">Itinerary Stops</h2>
          </div>
          <button
            type="button"
            onClick={() =>
              setItinerary((prev) => [
                ...prev,
                {
                  id: Date.now().toString(),
                  timeSlot: '11:00 AM',
                  title: '',
                  description: '',
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF6ED] text-[#123C2D] text-xs font-bold border border-[#E8DFD0] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Stop
          </button>
        </div>

        <div className="space-y-3">
          {itinerary.map((stop) => (
            <div
              key={stop.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200"
            >
              <input
                type="text"
                value={stop.timeSlot}
                onChange={(e) =>
                  setItinerary((prev) =>
                    prev.map((s) => (s.id === stop.id ? { ...s, timeSlot: e.target.value } : s)),
                  )
                }
                placeholder="09:00 AM"
                className="sm:col-span-2 text-xs border border-gray-300 rounded-lg px-2.5 py-2 bg-white"
              />
              <input
                type="text"
                value={stop.title}
                onChange={(e) =>
                  setItinerary((prev) =>
                    prev.map((s) => (s.id === stop.id ? { ...s, title: e.target.value } : s)),
                  )
                }
                placeholder="Stop title"
                className="sm:col-span-4 text-xs border border-gray-300 rounded-lg px-2.5 py-2 bg-white"
              />
              <input
                type="text"
                value={stop.description}
                onChange={(e) =>
                  setItinerary((prev) =>
                    prev.map((s) => (s.id === stop.id ? { ...s, description: e.target.value } : s)),
                  )
                }
                placeholder="Details..."
                className="sm:col-span-5 text-xs border border-gray-300 rounded-lg px-2.5 py-2 bg-white"
              />
              <button
                type="button"
                onClick={() => setItinerary((prev) => prev.filter((s) => s.id !== stop.id))}
                className="sm:col-span-1 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Included / Excluded */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3">
          <h3 className="font-serif text-base font-bold text-[#123C2D] flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" /> Included
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newIncluded}
              onChange={(e) => setNewIncluded(e.target.value)}
              placeholder="Add inclusion..."
              className="flex-1 text-xs border border-gray-300 rounded-lg px-3 py-2"
            />
            <button
              type="button"
              onClick={() => {
                if (newIncluded.trim()) {
                  setIncludedList((p) => [...p, newIncluded.trim()]);
                  setNewIncluded('');
                }
              }}
              className="px-3 py-2 bg-[#123C2D] text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              Add
            </button>
          </div>
          <ul className="space-y-1.5 text-xs">
            {includedList.map((item, i) => (
              <li key={i} className="flex items-center justify-between bg-gray-50 px-3 py-1.5 rounded-lg">
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => setIncludedList((p) => p.filter((_, idx) => idx !== i))}
                  className="text-red-500 cursor-pointer"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3">
          <h3 className="font-serif text-base font-bold text-[#123C2D]">Excluded</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newExcluded}
              onChange={(e) => setNewExcluded(e.target.value)}
              placeholder="Add exclusion..."
              className="flex-1 text-xs border border-gray-300 rounded-lg px-3 py-2"
            />
            <button
              type="button"
              onClick={() => {
                if (newExcluded.trim()) {
                  setExcludedList((p) => [...p, newExcluded.trim()]);
                  setNewExcluded('');
                }
              }}
              className="px-3 py-2 bg-[#123C2D] text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              Add
            </button>
          </div>
          <ul className="space-y-1.5 text-xs">
            {excludedList.map((item, i) => (
              <li key={i} className="flex items-center justify-between bg-gray-50 px-3 py-1.5 rounded-lg">
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => setExcludedList((p) => p.filter((_, idx) => idx !== i))}
                  className="text-red-500 cursor-pointer"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </form>
  );
}
