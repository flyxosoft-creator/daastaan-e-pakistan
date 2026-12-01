'use client';

import React, { useState, useEffect } from 'react';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  MapPin,
  Plus,
  Search,
  Edit3,
  Globe,
  CheckCircle2,
  X,
  Compass,
  Users,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

interface CityItem {
  id: string;
  name: string;
  slug: string;
  heroImage: string;
  introCopy: string;
  seoTitle: string;
  seoDescription: string;
  isActive: boolean;
  sortOrder: number;
  _count?: {
    packages: number;
    guides: number;
  };
}

const INITIAL_CITIES: CityItem[] = [
  {
    id: 'city-lahore',
    name: 'Lahore',
    slug: 'lahore',
    heroImage: '/images/destinations/lahore-hero.jpg',
    introCopy:
      'The cultural heart of Pakistan — 2,000 years of Mughal architecture, vibrant Walled City alleys, Sufi shrines, and culinary trails.',
    seoTitle: 'Lahore Heritage Tours & Local Storytellers | Daastaan-e-Pakistan',
    seoDescription:
      'Explore 35+ curated Lahore walking tours, Mughal royal experiences, food trails, and heritage escapes with verified local guides.',
    isActive: true,
    sortOrder: 1,
    _count: { packages: 35, guides: 14 },
  },
  {
    id: 'city-islamabad',
    name: 'Islamabad',
    slug: 'islamabad',
    heroImage: '/images/destinations/islamabad-hero.jpg',
    introCopy:
      'Pakistan’s serene green capital nestled against the Margalla Hills — blending architectural landmarks, trails, and Lok Virsa heritage.',
    seoTitle: 'Islamabad Cultural & Margalla Tours | Daastaan-e-Pakistan',
    seoDescription:
      'Discover Islamabad with private cultural historians, sunrise hikes in Margalla Hills, and Faisal Mosque architectural walks.',
    isActive: true,
    sortOrder: 2,
    _count: { packages: 6, guides: 8 },
  },
  {
    id: 'city-hunza',
    name: 'Hunza Valley',
    slug: 'hunza',
    heroImage: '/images/destinations/hunza-hero.jpg',
    introCopy:
      'High-altitude Silk Road kingdom surrounded by Rakaposhi and Ultar Sar, ancient Baltit & Altit forts, and apricot orchards.',
    seoTitle: 'Hunza Valley Luxury Expeditions | Daastaan-e-Pakistan',
    seoDescription:
      'Bespoke cultural and mountain journeys across Hunza, Karimabad, and Attabad with certified northern guides.',
    isActive: false,
    sortOrder: 3,
    _count: { packages: 4, guides: 5 },
  },
  {
    id: 'city-skardu',
    name: 'Skardu',
    slug: 'skardu',
    heroImage: '/images/destinations/skardu-hero.jpg',
    introCopy:
      'Gateway to the Karakoram giants, Deosai Plains, Shangrila lakes, and centuries-old Balti Tibetan-influenced fortresses.',
    seoTitle: 'Skardu & Baltistan Private Tours | Daastaan-e-Pakistan',
    seoDescription:
      'Explore Skardu lakes, Shigar Fort, and high-altitude valleys with universal safety tracking.',
    isActive: false,
    sortOrder: 4,
    _count: { packages: 3, guides: 4 },
  },
  {
    id: 'city-karachi',
    name: 'Karachi',
    slug: 'karachi',
    heroImage: '/images/destinations/karachi-hero.jpg',
    introCopy:
      'Arabian Sea metropolis of sandstone heritage, Frere Hall, bustling coastal spice markets, and vibrant culinary heritage.',
    seoTitle: 'Karachi Architecture & Coastal Tours | Daastaan-e-Pakistan',
    seoDescription:
      'Curated city highlights, Burns Road food walks, and colonial sandstone tours in Karachi.',
    isActive: false,
    sortOrder: 5,
    _count: { packages: 2, guides: 3 },
  },
];

const EMPTY_FORM: Omit<CityItem, 'id' | '_count'> = {
  name: '',
  slug: '',
  heroImage: '',
  introCopy: '',
  seoTitle: '',
  seoDescription: '',
  isActive: true,
  sortOrder: 10,
};

export default function AdminCitiesPage() {
  const [cities, setCities] = useState<CityItem[]>(INITIAL_CITIES);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCity, setEditingCity] = useState<CityItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadCities = async () => {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (!apiUrl) return;
      try {
        const res = await fetch(`${apiUrl}/v1/cities?onlyActive=false`);
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : null;
          if (list && list.length > 0) {
            setCities(list);
          }
        }
      } catch {
        // Fallback to baseline city list when API is offline
      }
    };
    loadCities();
  }, []);

  const filtered = cities.filter((city) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return city.name.toLowerCase().includes(q) || city.slug.toLowerCase().includes(q);
  });

  const openCreateModal = () => {
    setEditingCity(null);
    setForm({ ...EMPTY_FORM, sortOrder: cities.length + 1 });
    setModalOpen(true);
  };

  const openEditModal = (city: CityItem) => {
    setEditingCity(city);
    setForm({
      name: city.name,
      slug: city.slug,
      heroImage: city.heroImage,
      introCopy: city.introCopy,
      seoTitle: city.seoTitle,
      seoDescription: city.seoDescription,
      isActive: city.isActive,
      sortOrder: city.sortOrder,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.slug.trim()) {
      toast.error('City name and URL slug are required.');
      return;
    }

    setSaving(true);
    const normalizedSlug = form.slug.toLowerCase().trim().replace(/\s+/g, '-');

    if (editingCity) {
      setCities((prev) =>
        prev.map((c) =>
          c.id === editingCity.id ? { ...c, ...form, slug: normalizedSlug } : c,
        ),
      );
      toast.success(`Updated ${form.name} destination & SEO settings`);
    } else {
      const newCity: CityItem = {
        id: `city-${Date.now()}`,
        ...form,
        slug: normalizedSlug,
        heroImage: form.heroImage || '/images/destinations/lahore-hero.jpg',
        _count: { packages: 0, guides: 0 },
      };
      setCities((prev) => [...prev, newCity].sort((a, b) => a.sortOrder - b.sortOrder));
      toast.success(`Added destination: ${form.name}`);
    }

    setSaving(false);
    setModalOpen(false);
  };

  const handleToggleActive = (city: CityItem) => {
    setCities((prev) =>
      prev.map((c) => (c.id === city.id ? { ...c, isActive: !c.isActive } : c)),
    );
    toast.success(
      `${city.name} is now ${!city.isActive ? 'ACTIVE on customer site' : 'HIDDEN (Phase 2 / Draft)'}`,
    );
  };

  const handleDelete = (city: CityItem) => {
    setCities((prev) => prev.filter((c) => c.id !== city.id));
    toast.success(`Removed ${city.name}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Destination Cities &amp; SEO Pages
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Manage launch cities, `/explore/[city]` landing copy, visibility toggles &amp; search metadata
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#123C2D] text-white text-xs font-bold rounded-xl hover:bg-[#1a5540] transition shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#B99550]" />
          <span>Add Destination City</span>
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-bold text-gray-500">Total Cities</span>
            <p className="text-2xl font-serif font-bold text-[#123C2D] mt-0.5">{cities.length}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#123C2D]/10 text-[#123C2D] flex items-center justify-center">
            <MapPin className="w-5 h-5 text-[#B99550]" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-bold text-gray-500">Live Launch Cities</span>
            <p className="text-2xl font-serif font-bold text-emerald-700 mt-0.5">
              {cities.filter((c) => c.isActive).length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-bold text-gray-500">Phase 2 Expansion</span>
            <p className="text-2xl font-serif font-bold text-amber-700 mt-0.5">
              {cities.filter((c) => !c.isActive).length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search destination name or slug..."
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#B99550] focus:bg-white transition"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Cities Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase font-bold text-gray-500 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Destination</th>
                <th className="px-5 py-3.5">Public URL</th>
                <th className="px-5 py-3.5">Inventory</th>
                <th className="px-5 py-3.5">SEO Meta Title</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((city) => (
                <tr key={city.id} className="hover:bg-gray-50/70 transition">
                  <td className="px-5 py-4">
                    <div className="font-serif font-bold text-sm text-[#123C2D]">
                      {city.name}
                    </div>
                    <div className="text-[11px] text-gray-500 line-clamp-1 max-w-xs">
                      {city.introCopy}
                    </div>
                  </td>
                  <td className="px-5 py-4 font-mono text-[11px] text-gray-600">
                    /explore/{city.slug}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3 text-[11px] text-gray-700 font-semibold">
                      <span className="flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5 text-[#B99550]" />
                        {city._count?.packages ?? 0} tours
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#123C2D]" />
                        {city._count?.guides ?? 0} guides
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-[11px] text-gray-600 max-w-xs truncate">
                    {city.seoTitle}
                  </td>
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(city)}
                      className="cursor-pointer"
                      title="Click to toggle visibility"
                    >
                      <StatusBadge status={city.isActive ? 'ACTIVE' : 'PENDING'} />
                    </button>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(city)}
                        className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
                        title="Edit City"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(city)}
                        className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                        title="Remove City"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-gray-200 overflow-hidden">
            <div className="bg-[#123C2D] text-white px-6 py-4 flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold">
                {editingCity ? `Edit ${editingCity.name}` : 'Add New Destination City'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">City Name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name: val,
                        slug: editingCity
                          ? prev.slug
                          : val.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-'),
                      }));
                    }}
                    placeholder="e.g. Multan"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:border-[#B99550]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">URL Slug</label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="e.g. multan"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl font-mono focus:outline-none focus:border-[#B99550]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Hero Image URL</label>
                <input
                  type="text"
                  value={form.heroImage}
                  onChange={(e) => setForm({ ...form, heroImage: e.target.value })}
                  placeholder="/images/destinations/lahore-hero.jpg"
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:border-[#B99550]"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Introductory Editorial Copy</label>
                <textarea
                  rows={2}
                  required
                  value={form.introCopy}
                  onChange={(e) => setForm({ ...form, introCopy: e.target.value })}
                  placeholder="Describe the heritage and spirit of this city..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:border-[#B99550]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">SEO Meta Title</label>
                  <input
                    type="text"
                    required
                    value={form.seoTitle}
                    onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:border-[#B99550]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Display Sort Order</label>
                  <input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:border-[#B99550]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">SEO Meta Description</label>
                <textarea
                  rows={2}
                  required
                  value={form.seoDescription}
                  onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:border-[#B99550]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="rounded text-[#123C2D]"
                />
                <span className="font-semibold text-gray-700">
                  Active &amp; visible on public Daastaan website
                </span>
              </label>

              <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-300 font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#123C2D] text-white font-bold hover:bg-[#1a5540] cursor-pointer"
                >
                  {saving ? 'Saving...' : editingCity ? 'Save Changes' : 'Create City'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
