'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  UserPlus,
  ShieldCheck,
  ShieldAlert,
  Star,
  MapPin,
  Lock,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  RefreshCw,
  AlertCircle,
  Calendar,
  Link2,
} from 'lucide-react';

interface GuideItem {
  id: string;
  name: string;
  bio: string;
  gender: 'MALE' | 'FEMALE' | 'NON_BINARY' | 'PREFER_NOT_TO_SAY';
  languages: string[];
  specialities: string[];
  avatarUrl: string;
  rating: number;
  reviewCount: number;
  completedTours: number;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  policeStatus: 'PENDING' | 'CLEARED' | 'REJECTED';
  isVerified: boolean;
  cnicMasked: string;
  whatsappNumber?: string | null;
  city?: { id: string; name: string; slug: string };
}

interface CityOption {
  id: string;
  name: string;
}

export default function GuidesManagementPage() {
  const [guides, setGuides] = useState<GuideItem[]>([]);
  const [cities, setCities] = useState<CityOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [inspectingGuide, setInspectingGuide] = useState<GuideItem | null>(null);
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [busy, setBusy] = useState(false);

  // Onboarding state
  const [formName, setFormName] = useState('');
  const [formGender, setFormGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [formCityId, setFormCityId] = useState('');
  const [formCnic, setFormCnic] = useState('');
  const [formLanguages, setFormLanguages] = useState('Urdu, English');
  const [formSpecialities, setFormSpecialities] = useState('Heritage Walks, Storytelling');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formBio, setFormBio] = useState('');

  // Quick availability block inside drawer
  const [blockDate, setBlockDate] = useState('');
  const [blockMessage, setBlockMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [guidesRes, citiesRes] = await Promise.all([
        fetch('/api/guides', { cache: 'no-store' }),
        fetch('/api/cities', { cache: 'no-store' }),
      ]);
      const guidesJson = await guidesRes.json().catch(() => []);
      if (!guidesRes.ok) {
        throw new Error(guidesJson?.message || guidesJson?.error || 'Failed to load guides');
      }
      setGuides(Array.isArray(guidesJson) ? guidesJson : guidesJson?.items || []);

      if (citiesRes.ok) {
        const cJson = await citiesRes.json().catch(() => []);
        const list = Array.isArray(cJson) ? cJson : cJson?.items || [];
        setCities(list);
        if (list.length > 0 && !formCityId) {
          setFormCityId(list[0].id);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load guide roster');
    } finally {
      setLoading(false);
    }
  }, [formCityId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = guides.filter((g) => {
    if (cityFilter && g.city?.id !== cityFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (
        g.name.toLowerCase().includes(q) ||
        g.specialities.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleOnboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/guides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          gender: formGender,
          cityId: formCityId,
          cnic: formCnic,
          bio: formBio || 'Certified regional storyteller and cultural escort.',
          languages: formLanguages
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          specialities: formSpecialities
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          whatsappNumber: formWhatsapp || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || json?.error || 'Failed to onboard guide');

      setShowOnboardModal(false);
      setFormName('');
      setFormCnic('');
      setFormWhatsapp('');
      setFormBio('');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Guide onboarding failed');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyUpdate = async (
    guideId: string,
    newStatus: 'ACTIVE' | 'PENDING' | 'SUSPENDED',
    newPoliceStatus: 'PENDING' | 'CLEARED' | 'REJECTED',
  ) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/guides/${encodeURIComponent(guideId)}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          policeStatus: newPoliceStatus,
        }),
      });
      const updated = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(updated?.message || 'Verification update failed');

      setGuides((prev) =>
        prev.map((g) => (g.id === guideId ? { ...g, ...updated } : g)),
      );
      if (inspectingGuide?.id === guideId) {
        setInspectingGuide((prev) => (prev ? { ...prev, ...updated } : null));
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to update verification status');
    } finally {
      setBusy(false);
    }
  };

  const handleSetAvailability = async (guideId: string, isBlocked: boolean) => {
    if (!blockDate) return;
    setBusy(true);
    setBlockMessage(null);
    try {
      const res = await fetch(`/api/guides/${encodeURIComponent(guideId)}/availability`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: blockDate, isBlocked }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Failed to update availability');
      setBlockMessage(
        `${isBlocked ? 'Blocked' : 'Opened'} ${blockDate} for assignment.`,
      );
    } catch (err: any) {
      setError(err?.message || 'Availability update failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyGuidePwaLink = async (guideId: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/guides/${encodeURIComponent(guideId)}/access-link`, {
        method: 'POST',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.url) {
        throw new Error(json?.message || json?.error || 'Could not generate Guide PWA link');
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(json.url).catch(() => {});
      }
      setBlockMessage(`Copied signed Guide PWA link: ${json.url}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate Guide PWA link');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Guide Roster &amp; Verification
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Manage certified guides, AES-256 encrypted CNICs, police clearance &amp; availability
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold rounded-xl hover:bg-gray-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOnboardModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#123C2D] text-white text-xs font-bold rounded-xl hover:bg-[#1a5540] transition shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#B99550]" />
            <span>Onboard New Guide</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {blockMessage && !inspectingGuide && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold break-all">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{blockMessage}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search guides by name or speciality..."
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#B99550] focus:bg-white transition"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
        </div>

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 text-gray-700 focus:outline-none focus:border-[#B99550] w-full sm:w-auto"
        >
          <option value="">All City Hubs</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">Guide &amp; City</th>
                <th className="py-3.5 px-4">Languages &amp; Specialties</th>
                <th className="py-3.5 px-4">CNIC Security</th>
                <th className="py-3.5 px-4">Police Clearance</th>
                <th className="py-3.5 px-4">Rating &amp; Tours</th>
                <th className="py-3.5 px-4">Roster Status</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    Loading certified guide roster...
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((g) => (
                  <tr key={g.id} className="hover:bg-gray-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#123C2D] text-[#E5B558] font-bold flex items-center justify-center text-xs shrink-0">
                          {g.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-[#123C2D] flex items-center gap-1.5">
                            <span>{g.name}</span>
                            {g.gender === 'FEMALE' && (
                              <span className="px-1.5 py-0.5 text-[9px] bg-pink-50 text-pink-700 rounded font-bold">
                                Female
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-gray-400 flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {g.city?.name || 'Pakistan'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-gray-800">{g.languages.join(', ')}</div>
                      <div className="text-[10px] text-gray-400">
                        {g.specialities.join(' • ')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-gray-600">
                        <Lock className="w-3 h-3 text-emerald-600" />
                        <span>{g.cnicMasked}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {g.policeStatus === 'CLEARED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          <ShieldCheck className="w-3 h-3" /> CLEARED
                        </span>
                      ) : g.policeStatus === 'REJECTED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-50 text-red-700">
                          <XCircle className="w-3 h-3" /> REJECTED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">
                          <ShieldAlert className="w-3 h-3" /> PENDING
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1 font-bold text-[#123C2D]">
                        <Star className="w-3.5 h-3.5 text-[#E5B558] fill-[#E5B558]" />
                        <span>{g.rating > 0 ? g.rating.toFixed(1) : 'New'}</span>
                      </div>
                      <div className="text-[10px] text-gray-400">{g.completedTours} tours</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          g.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : g.status === 'PENDING'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {g.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyGuidePwaLink(g.id)}
                          title="Copy signed Guide Check-In PWA URL"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-[#123C2D] font-bold text-[11px] hover:bg-gray-100 transition cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#B99550]" />
                          <span>PWA Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBlockMessage(null);
                            setInspectingGuide(g);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-[#123C2D] font-bold text-[11px] hover:bg-gray-100 transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#B99550]" />
                          <span>Inspect &amp; Vet</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No guides matched your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboarding Modal */}
      {showOnboardModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleOnboard}
            className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-lg overflow-hidden"
          >
            <div className="p-5 bg-[#123C2D] text-[#FAF6ED] flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">Onboard Local Storyteller</h3>
              <button
                type="button"
                onClick={() => setShowOnboardModal(false)}
                className="text-gray-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Full Name *</label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Tariq Mahmood"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Gender *</label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value as 'MALE' | 'FEMALE')}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">City Hub *</label>
                  <select
                    required
                    value={formCityId}
                    onChange={(e) => setFormCityId(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">
                    CNIC Number * (AES-256 Encrypted)
                  </label>
                  <input
                    required
                    value={formCnic}
                    onChange={(e) => setFormCnic(e.target.value)}
                    placeholder="35202-1234567-1"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Languages</label>
                  <input
                    value={formLanguages}
                    onChange={(e) => setFormLanguages(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">WhatsApp Number</label>
                  <input
                    value={formWhatsapp}
                    onChange={(e) => setFormWhatsapp(e.target.value)}
                    placeholder="+923001234567"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Specialities (comma-separated)</label>
                <input
                  value={formSpecialities}
                  onChange={(e) => setFormSpecialities(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Bio</label>
                <textarea
                  rows={2}
                  value={formBio}
                  onChange={(e) => setFormBio(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOnboardModal(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#123C2D] text-[#FAF6ED] font-bold cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Encrypting & Saving...' : 'Create Guide Record'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Inspection & Vetting Drawer */}
      {inspectingGuide && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-5 bg-[#123C2D] text-[#FAF6ED] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#B99550] text-[#123C2D] font-bold flex items-center justify-center">
                  {inspectingGuide.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold leading-tight">
                    {inspectingGuide.name}
                  </h3>
                  <p className="text-[11px] text-[#E5B558]">
                    {inspectingGuide.city?.name} • {inspectingGuide.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectingGuide(null)}
                className="p-1 text-gray-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">
                    CNIC Status (Encrypted at Rest)
                  </span>
                  <span className="font-mono font-bold text-gray-800">
                    {inspectingGuide.cnicMasked}
                  </span>
                </div>
                <Lock className="w-4 h-4 text-emerald-600" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">
                    Roster Status
                  </span>
                  <span className="font-bold text-[#123C2D]">{inspectingGuide.status}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">
                    Police Clearance
                  </span>
                  <span className="font-bold text-[#123C2D]">
                    {inspectingGuide.policeStatus}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-2">
                <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#B99550]" /> Date Availability Override
                </span>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={blockDate}
                    onChange={(e) => setBlockDate(e.target.value)}
                    className="flex-1 text-xs border border-gray-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    disabled={busy || !blockDate}
                    onClick={() => handleSetAvailability(inspectingGuide.id, true)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 font-bold border border-red-200 cursor-pointer"
                  >
                    Block
                  </button>
                  <button
                    type="button"
                    disabled={busy || !blockDate}
                    onClick={() => handleSetAvailability(inspectingGuide.id, false)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 cursor-pointer"
                  >
                    Open
                  </button>
                </div>
                {blockMessage && <p className="text-[11px] text-emerald-700 font-semibold">{blockMessage}</p>}
              </div>

              <div className="pt-2 space-y-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">
                  Verification Decisions
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleVerifyUpdate(inspectingGuide.id, 'ACTIVE', 'CLEARED')}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve &amp; Activate
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleVerifyUpdate(inspectingGuide.id, 'SUSPENDED', 'REJECTED')}
                    className="flex-1 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" /> Suspend
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
