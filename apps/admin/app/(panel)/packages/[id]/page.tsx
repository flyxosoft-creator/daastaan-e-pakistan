'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Compass,
  Clock,
  Sparkles,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface ItineraryItem {
  id: string;
  timeSlot: string;
  title: string;
  description: string;
}

interface AddOnItem {
  id: string;
  name: string;
  description: string;
  pricePkr: number;
  isActive: boolean;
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

export default function EditPackagePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = React.use(params);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [cities, setCities] = useState<CityOption[]>([]);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [cityId, setCityId] = useState('');
  const [tier, setTier] = useState('CULTURAL');
  const [durationUnit, setDurationUnit] = useState<'HOURS' | 'DAYS'>('HOURS');
  const [durationValue, setDurationValue] = useState(4);
  const [basePriceRupees, setBasePriceRupees] = useState(5000);
  const [minParty, setMinParty] = useState(1);
  const [maxParty, setMaxParty] = useState(8);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED' | 'ARCHIVED'>('PUBLISHED');
  const [itinerary, setItinerary] = useState<ItineraryItem[]>([]);
  const [addOns, setAddOns] = useState<AddOnItem[]>([]);

  // New add-on form
  const [addonName, setAddonName] = useState('');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonPriceRupees, setAddonPriceRupees] = useState(2500);
  const [addonBusy, setAddonBusy] = useState(false);

  const loadPackage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pkgRes, cityRes] = await Promise.all([
        fetch(`/api/packages/${encodeURIComponent(resolvedParams.id)}`, { cache: 'no-store' }),
        fetch('/api/cities', { cache: 'no-store' }),
      ]);
      const pkg = await pkgRes.json().catch(() => ({}));
      if (!pkgRes.ok) throw new Error(pkg?.message || pkg?.error || 'Package not found');

      if (cityRes.ok) {
        const c = await cityRes.json().catch(() => []);
        setCities(Array.isArray(c) ? c : c?.items || []);
      }

      setTitle(pkg.title || '');
      setSlug(pkg.slug || '');
      setCityId(pkg.cityId || pkg.city?.id || '');
      setTier(pkg.tier || 'CULTURAL');
      if (pkg.durationDays) {
        setDurationUnit('DAYS');
        setDurationValue(pkg.durationDays);
      } else {
        setDurationUnit('HOURS');
        setDurationValue(pkg.durationHours || 4);
      }
      setBasePriceRupees(Math.round((pkg.basePricePkr || 0) / 100));
      setMinParty(pkg.minParty || 1);
      setMaxParty(pkg.maxParty || 8);
      setDescription(pkg.description || '');
      setStatus(pkg.status || 'DRAFT');
      const rawItinerary = Array.isArray(pkg.itinerary) ? pkg.itinerary : [];
      setItinerary(
        rawItinerary.map((s: any, idx: number) => ({
          id: `${idx}-${s.timeSlot || ''}`,
          timeSlot: s.timeSlot || '',
          title: s.title || '',
          description: s.description || '',
        })),
      );
      setAddOns(Array.isArray(pkg.addOns) ? pkg.addOns : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load package');
    } finally {
      setLoading(false);
    }
  }, [resolvedParams.id]);

  useEffect(() => {
    loadPackage();
  }, [loadPackage]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(`/api/packages/${encodeURIComponent(resolvedParams.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
          status,
          itinerary: itinerary.map(({ timeSlot, title: t, description: d }) => ({
            timeSlot,
            title: t,
            description: d,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Update failed');
      setToast('Package changes saved to database.');
    } catch (err: any) {
      setError(err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAddOn = async () => {
    if (!addonName.trim()) return;
    setAddonBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/packages/${encodeURIComponent(resolvedParams.id)}/addons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: addonName.trim(),
          description: addonDesc.trim() || addonName.trim(),
          pricePkr: Math.round(Number(addonPriceRupees) * 100),
          isActive: true,
        }),
      });
      const created = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(created?.message || 'Failed to add add-on');
      setAddOns((prev) => [...prev, created]);
      setAddonName('');
      setAddonDesc('');
    } catch (err: any) {
      setError(err?.message || 'Unable to add add-on');
    } finally {
      setAddonBusy(false);
    }
  };

  const handleToggleAddOn = async (addon: AddOnItem) => {
    const res = await fetch(`/api/packages/addons/${encodeURIComponent(addon.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !addon.isActive }),
    });
    if (res.ok) {
      setAddOns((prev) =>
        prev.map((a) => (a.id === addon.id ? { ...a, isActive: !a.isActive } : a)),
      );
    }
  };

  const handleDeleteAddOn = async (addonId: string) => {
    const res = await fetch(`/api/packages/addons/${encodeURIComponent(addonId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadPackage();
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-gray-500">Loading package record...</div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      <form onSubmit={handleSave} className="space-y-6">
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
                Edit Package
              </h1>
              <p className="text-xs font-mono text-gray-500">{resolvedParams.id}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-[#123C2D]"
            >
              <option value="PUBLISHED">Published (Live)</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 bg-[#123C2D] text-[#FAF6ED] text-xs font-bold rounded-xl hover:bg-[#1a5540] transition shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4 text-[#B99550]" />
              <span>{saving ? 'Updating...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {toast && (
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> {toast}
            </span>
            <button
              type="button"
              onClick={() => router.push('/packages')}
              className="underline font-bold cursor-pointer"
            >
              Back to List
            </button>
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
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs font-medium border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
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
                className="w-full text-xs font-mono border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
                City Hub
              </label>
              <select
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
                className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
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
                Tier
              </label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value)}
                className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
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
                Base Price per Guest (PKR)
              </label>
              <input
                type="number"
                min={100}
                value={basePriceRupees}
                onChange={(e) => setBasePriceRupees(Number(e.target.value))}
                className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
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
                Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2.5 bg-gray-50/50"
              />
            </div>
          </div>
        </div>

        {/* Itinerary Editor */}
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
                    timeSlot: '02:00 PM',
                    title: 'New Itinerary Stop',
                    description: 'Describe the landmark or activity...',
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
      </form>

      {/* Add-Ons Section */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <Sparkles className="w-5 h-5 text-[#B99550]" />
          <h2 className="font-serif text-lg font-bold text-[#123C2D]">Package Add-Ons</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#FAF6ED]/60 p-4 rounded-xl border border-[#E8DFD0]">
          <input
            type="text"
            value={addonName}
            onChange={(e) => setAddonName(e.target.value)}
            placeholder="Add-on name (e.g. Hotel Pickup)"
            className="sm:col-span-4 text-xs border border-gray-300 rounded-lg px-3 py-2 bg-white"
          />
          <input
            type="text"
            value={addonDesc}
            onChange={(e) => setAddonDesc(e.target.value)}
            placeholder="Brief description"
            className="sm:col-span-4 text-xs border border-gray-300 rounded-lg px-3 py-2 bg-white"
          />
          <input
            type="number"
            min={100}
            value={addonPriceRupees}
            onChange={(e) => setAddonPriceRupees(Number(e.target.value))}
            placeholder="PKR"
            className="sm:col-span-2 text-xs font-bold border border-gray-300 rounded-lg px-3 py-2 bg-white"
          />
          <button
            type="button"
            disabled={addonBusy}
            onClick={handleCreateAddOn}
            className="sm:col-span-2 px-3 py-2 bg-[#123C2D] text-[#FAF6ED] text-xs font-bold rounded-lg hover:bg-[#1a5540] cursor-pointer"
          >
            {addonBusy ? 'Adding...' : 'Add Add-On'}
          </button>
        </div>

        <div className="divide-y divide-gray-100">
          {addOns.map((a) => (
            <div key={a.id} className="py-3 flex items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-bold text-[#123C2D]">{a.name}</p>
                <p className="text-[11px] text-gray-500">{a.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-[#123C2D]">
                  ₨ {(a.pricePkr / 100).toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleAddOn(a)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                    a.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {a.isActive ? 'ACTIVE' : 'INACTIVE'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteAddOn(a.id)}
                  className="text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {addOns.length === 0 && (
            <p className="text-xs text-gray-400 py-4 text-center">No add-ons configured yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
