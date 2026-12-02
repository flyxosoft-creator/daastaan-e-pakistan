'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  Edit3,
  Eye,
  Compass,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Trash2,
  AlertCircle,
} from 'lucide-react';

interface AdminPackageItem {
  id: string;
  slug: string;
  title: string;
  tier: string;
  durationHours: number | null;
  durationDays: number | null;
  basePricePkr: number;
  minParty: number;
  maxParty: number;
  status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
  bookingCount: number;
  rating: number;
  city?: { id: string; name: string; slug: string };
  _count?: { bookings: number; addOns: number };
}

interface CityOption {
  id: string;
  name: string;
}

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState<AdminPackageItem[]>([]);
  const [cities, setCities] = useState<CityOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pkgRes, cityRes] = await Promise.all([
        fetch('/api/packages', { cache: 'no-store' }),
        fetch('/api/cities', { cache: 'no-store' }),
      ]);
      const pkgJson = await pkgRes.json().catch(() => []);
      if (!pkgRes.ok) {
        throw new Error(pkgJson?.message || pkgJson?.error || 'Failed to load packages');
      }
      setPackages(Array.isArray(pkgJson) ? pkgJson : pkgJson?.items || []);

      if (cityRes.ok) {
        const cityJson = await cityRes.json().catch(() => []);
        setCities(Array.isArray(cityJson) ? cityJson : cityJson?.items || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load packages');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = packages.filter((pkg) => {
    if (cityFilter && pkg.city?.id !== cityFilter) return false;
    if (statusFilter && pkg.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (
        pkg.title.toLowerCase().includes(q) ||
        pkg.slug.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const toggleStatus = async (pkg: AdminPackageItem) => {
    const nextStatus = pkg.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    setBusyId(pkg.id);
    try {
      const res = await fetch(`/api/packages/${encodeURIComponent(pkg.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message || 'Failed to update status');
      }
      setPackages((prev) =>
        prev.map((p) => (p.id === pkg.id ? { ...p, status: nextStatus } : p)),
      );
    } catch (err: any) {
      setError(err?.message || 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (pkg: AdminPackageItem) => {
    if (!confirm(`Delete or archive "${pkg.title}"?`)) return;
    setBusyId(pkg.id);
    try {
      const res = await fetch(`/api/packages/${encodeURIComponent(pkg.id)}`, {
        method: 'DELETE',
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.message || 'Failed to delete package');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const formatDuration = (pkg: AdminPackageItem) => {
    if (pkg.durationDays) return `${pkg.durationDays} Days`;
    if (pkg.durationHours) return `${pkg.durationHours} Hours`;
    return 'Flexible';
  };

  const webUrl = process.env.NEXT_PUBLIC_WEB_URL || 'http://localhost:3000';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Experience Packages
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Create, edit, publish, and configure curated cultural, culinary & expedition packages
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold rounded-xl hover:bg-gray-50 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B99550] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <Link
            href="/packages/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#123C2D] text-[#FAF6ED] text-xs font-bold rounded-xl hover:bg-[#1a5540] transition shadow-sm"
          >
            <Plus className="w-4 h-4 text-[#B99550]" />
            <span>Create New Experience</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search experiences or slugs..."
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#B99550] focus:bg-white transition"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 text-gray-700 focus:outline-none focus:border-[#B99550]"
          >
            <option value="">All Destinations</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 text-gray-700 focus:outline-none focus:border-[#B99550]"
          >
            <option value="">All Statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">Experience Title & Tier</th>
                <th className="py-3.5 px-4">City / Hub</th>
                <th className="py-3.5 px-4">Duration / Cap</th>
                <th className="py-3.5 px-4 text-right">Base Price (PKR)</th>
                <th className="py-3.5 px-4 text-center">Bookings</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    Loading live packages from database...
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((pkg) => (
                  <tr key={pkg.id} className="hover:bg-gray-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#FAF6ED] border border-[#E8DFD0] flex items-center justify-center text-[#123C2D] shrink-0">
                          <Compass className="w-4 h-4 text-[#B99550]" />
                        </div>
                        <div>
                          <p className="font-bold text-[#123C2D]">{pkg.title}</p>
                          <p className="text-[10px] text-gray-400 font-mono">
                            /{pkg.slug} •{' '}
                            <span className="text-[#B99550] font-bold">{pkg.tier}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-gray-700">
                      {pkg.city?.name || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">
                      <div>{formatDuration(pkg)}</div>
                      <div className="text-[10px] text-gray-400">
                        {pkg.minParty}–{pkg.maxParty} guests
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#123C2D]">
                      ₨ {(pkg.basePricePkr / 100).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-gray-700">
                      {pkg._count?.bookings ?? pkg.bookingCount}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        disabled={busyId === pkg.id}
                        onClick={() => toggleStatus(pkg)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition cursor-pointer ${
                          pkg.status === 'PUBLISHED'
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : pkg.status === 'ARCHIVED'
                              ? 'bg-gray-200 text-gray-600'
                              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {pkg.status === 'PUBLISHED' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-gray-400" />
                        )}
                        {pkg.status}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <a
                          href={`${webUrl}/packages/${pkg.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-[#123C2D] transition"
                          title="Preview Public Page"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </a>
                        <Link
                          href={`/packages/${pkg.id}`}
                          className="p-1.5 rounded-lg border border-gray-200 text-[#123C2D] hover:bg-[#FAF6ED] transition"
                          title="Edit Package & Add-Ons"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#B99550]" />
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === pkg.id}
                          onClick={() => handleDelete(pkg)}
                          className="p-1.5 rounded-lg border border-gray-200 text-red-500 hover:bg-red-50 transition cursor-pointer"
                          title="Delete / Archive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No packages match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
