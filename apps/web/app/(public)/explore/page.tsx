'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { PackageCard, PackageCardData } from '@/components/catalog/package-card';
import { FilterSidebar, FilterState } from '@/components/catalog/filter-sidebar';
import { LAHORE_PACKAGES } from '@/lib/lahore-packages';
import { PackageTier } from '@dep/shared';
import { Compass, Sparkles, Search, X, MapPin, SlidersHorizontal } from 'lucide-react';

// Comprehensive catalog packages covering all key destinations
const SAMPLE_PACKAGES: PackageCardData[] = [
  {
    id: '1',
    slug: 'lahore-walled-city-heritage-walk',
    title: 'Walled City Heritage Walk — 2,000 Years of Lahore',
    tier: PackageTier.CULTURAL,
    city: { name: 'Lahore', slug: 'lahore' },
    durationHours: 4,
    minParty: 1,
    maxParty: 8,
    images: ['https://images.unsplash.com/photo-1598890777032-bde835ba27c2?q=80&w=800&auto=format&fit=crop'],
    rating: 4.9,
    reviewCount: 47,
    description: 'Explore ancient gates, Wazir Khan Mosque, Lahore Fort & hidden Mughal havelis with a certified historian.',
  },
  {
    id: '2',
    slug: 'lahore-food-trail-gawalmandi',
    title: 'Gawalmandi Food Trail — A Taste of Living Heritage',
    tier: PackageTier.FOOD,
    city: { name: 'Lahore', slug: 'lahore' },
    durationHours: 3,
    minParty: 1,
    maxParty: 10,
    images: ['https://images.unsplash.com/photo-1601050690597-df0568f70950?q=80&w=800&auto=format&fit=crop'],
    rating: 4.9,
    reviewCount: 38,
    description: 'Wok-cooked Lahori karahi, slow-simmered nihari, piping hot naan, and rabri falooda with a local food expert.',
  },
  {
    id: '3',
    slug: 'hunza-silk-route-expedition',
    title: 'Hunza Valley Silk Route & Glacier Expedition',
    tier: PackageTier.NATURE,
    city: { name: 'Northern Pakistan', slug: 'northern-pakistan' },
    durationDays: 7,
    minParty: 2,
    maxParty: 8,
    images: ['https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=800&auto=format&fit=crop'],
    rating: 5.0,
    reviewCount: 34,
    description: 'Ancient Altit & Baltit forts, Passu Cones, Attabad Lake boating, and sunset views over Rakaposhi (7,788m).',
  },
  {
    id: '4',
    slug: 'skardu-deosai-safari',
    title: 'Skardu & Deosai High-Altitude Wilderness Safari',
    tier: PackageTier.NATURE,
    city: { name: 'Northern Pakistan', slug: 'northern-pakistan' },
    durationDays: 8,
    minParty: 2,
    maxParty: 8,
    images: ['https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=800&auto=format&fit=crop'],
    rating: 4.9,
    reviewCount: 28,
    description: 'Shangrila Resort, Katpana cold desert dunes, 400-year-old Shigar Fort, and the Land of Giants (Deosai Plains).',
  },
  {
    id: '5',
    slug: 'fairy-meadows-nanga-parbat-trek',
    title: 'Fairy Meadows & Nanga Parbat Base Camp Trek',
    tier: PackageTier.NATURE,
    city: { name: 'Northern Pakistan', slug: 'northern-pakistan' },
    durationDays: 6,
    minParty: 2,
    maxParty: 6,
    images: ['https://images.unsplash.com/photo-1519681393784-d120267933ba?q=80&w=800&auto=format&fit=crop'],
    rating: 5.0,
    reviewCount: 19,
    description: 'Legendary mountain Jeep track, pine forest hikes, and front-row camping beneath the 8,126m Killer Mountain.',
  },
  {
    id: '6',
    slug: 'swat-valley-alpine-escape',
    title: 'Swat Valley Heritage & Alpine Escape',
    tier: PackageTier.CULTURAL,
    city: { name: 'Northern Pakistan', slug: 'northern-pakistan' },
    durationDays: 5,
    minParty: 2,
    maxParty: 10,
    images: ['https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=800&auto=format&fit=crop'],
    rating: 4.8,
    reviewCount: 16,
    description: 'Buddhist Gandhara heritage, Malam Jabba ski chairlift, emerald gemstone markets, and lush pine valleys of Kalam.',
  },
  {
    id: '7',
    slug: 'islamabad-margalla-hills-sunrise-hike',
    title: 'Margalla Hills Sunrise Hike & Nature Trail',
    tier: PackageTier.NATURE,
    city: { name: 'Islamabad', slug: 'islamabad' },
    durationHours: 4,
    minParty: 1,
    maxParty: 12,
    images: ['https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=800&auto=format&fit=crop'],
    rating: 4.8,
    reviewCount: 29,
    description: 'Catch the dawn over the Himalayan foothills, wildlife observation, and breakfast at the panoramic Pir Sohawa ridge.',
  },
  {
    id: '8',
    slug: 'islamabad-cultural-city-tour',
    title: 'Capital City Cultural Tour — Faisal Mosque & Folk Heritage',
    tier: PackageTier.CULTURAL,
    city: { name: 'Islamabad', slug: 'islamabad' },
    durationHours: 6,
    minParty: 1,
    maxParty: 8,
    images: ['https://images.unsplash.com/photo-1584551246679-0daf3d275d0f?q=80&w=800&auto=format&fit=crop'],
    rating: 4.7,
    reviewCount: 22,
    description: 'Faisal Mosque architecture, Lok Virsa folk museum, Daman-e-Koh scenic overlook, and Pakistan Monument.',
  },
  {
    id: '9',
    slug: 'karachi-colonial-heritage-mangrove',
    title: 'Colonial Heritage & Arabian Sea Mangrove Kayak',
    tier: PackageTier.FOOD,
    city: { name: 'Karachi', slug: 'karachi' },
    durationHours: 6,
    minParty: 1,
    maxParty: 8,
    images: ['https://images.unsplash.com/photo-1590076215667-875d4ef2d7ee?q=80&w=800&auto=format&fit=crop'],
    rating: 4.8,
    reviewCount: 24,
    description: 'Empress Market, Mohatta Palace, Burns Road street-food feast, and sunset boat tour through Arabian Sea mangroves.',
  },
  {
    id: '10',
    slug: 'lahore-mughal-gardens-shalimar',
    title: 'Shalimar Gardens & Mughal Architecture Discovery',
    tier: PackageTier.CULTURAL,
    city: { name: 'Lahore', slug: 'lahore' },
    durationHours: 4,
    minParty: 1,
    maxParty: 10,
    images: ['https://images.unsplash.com/photo-1590076215667-875d4ef2d7ee?q=80&w=800&auto=format&fit=crop'],
    rating: 4.8,
    reviewCount: 19,
    description: 'Step into Emperor Shah Jahan\'s triple-terraced gardens with 410 fountains and intricate marble pavilions.',
  },
  ...LAHORE_PACKAGES,
];

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Read initial filter values from URL query parameters
  const initialCity = searchParams?.get('city') || '';
  const initialTier = searchParams?.get('tier') || '';
  const initialDuration = searchParams?.get('duration') || '';
  const initialGroupSize = searchParams?.get('groupSize') || '';
  const initialSearch = searchParams?.get('search') || '';
  const initialSort = searchParams?.get('sort') || 'popular';

  const [filters, setFilters] = useState<FilterState>({
    city: initialCity,
    tier: initialTier,
    duration: initialDuration,
    groupSize: initialGroupSize,
  });

  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sortBy, setSortBy] = useState(initialSort);
  const [visibleCount, setVisibleCount] = useState(12);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [catalogPackages, setCatalogPackages] = useState<PackageCardData[]>(SAMPLE_PACKAGES);

  // Hydrate catalog from live NestJS API when configured
  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl) return;
    fetch(`${apiUrl}/packages?limit=60`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const list = Array.isArray(json?.packages)
          ? json.packages
          : Array.isArray(json?.data?.packages)
          ? json.data.packages
          : Array.isArray(json?.data?.items)
          ? json.data.items
          : Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.items)
          ? json.items
          : null;
        if (list && list.length > 0) {
          setCatalogPackages(list);
        }
      })
      .catch(() => {
        // Retain static baseline catalog if API is unreachable during preview
      });
  }, []);

  // Sync state when URL params change
  useEffect(() => {
    if (searchParams) {
      const c = searchParams.get('city');
      const t = searchParams.get('tier');
      const d = searchParams.get('duration');
      const g = searchParams.get('groupSize');
      const s = searchParams.get('search');
      setFilters((prev) => ({
        city: c !== null ? c : prev.city,
        tier: t !== null ? t : prev.tier,
        duration: d !== null ? d : prev.duration,
        groupSize: g !== null ? g : prev.groupSize,
      }));
      if (s !== null) setSearchQuery(s);
    }
  }, [searchParams]);

  // Update URL query parameters on filter changes for bookmarking & sharing
  const updateUrl = (newFilters: FilterState, newSearch: string, newSort: string) => {
    const params = new URLSearchParams();
    if (newFilters.city) params.set('city', newFilters.city);
    if (newFilters.tier) params.set('tier', newFilters.tier);
    if (newFilters.duration) params.set('duration', newFilters.duration);
    if (newFilters.groupSize) params.set('groupSize', newFilters.groupSize);
    if (newSearch) params.set('search', newSearch);
    if (newSort && newSort !== 'popular') params.set('sort', newSort);

    const queryStr = params.toString();
    const newPath = queryStr ? `/explore?${queryStr}` : '/explore';
    window.history.replaceState(null, '', newPath);
  };

  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setVisibleCount(12);
    updateUrl(newFilters, searchQuery, sortBy);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setVisibleCount(12);
    updateUrl(filters, query, sortBy);
  };

  const handleSortChange = (sort: string) => {
    setSortBy(sort);
    updateUrl(filters, searchQuery, sort);
  };

  const handleResetFilters = () => {
    const emptyFilters = { city: '', tier: '', duration: '', groupSize: '' };
    setFilters(emptyFilters);
    setSearchQuery('');
    setSortBy('popular');
    setVisibleCount(12);
    router.replace('/explore');
  };

  // Filter packages across city, tier, duration, group size, and search
  const filteredPackages = catalogPackages.filter((pkg) => {
    if (filters.city && pkg.city.slug !== filters.city) return false;
    if (filters.tier && pkg.tier !== filters.tier) return false;

    if (filters.duration) {
      const days = pkg.durationDays || 0;
      const hours = pkg.durationHours || 0;
      if (filters.duration === 'half-day' && (days >= 1 || hours > 4)) return false;
      if (filters.duration === 'full-day' && (days > 1 || (days === 0 && hours <= 4))) return false;
      if (filters.duration === 'multi-day' && days < 2) return false;
    }

    if (filters.groupSize) {
      const minP = pkg.minParty || 1;
      const maxP = pkg.maxParty || 12;
      if (filters.groupSize === 'solo' && minP > 2) return false;
      if (filters.groupSize === 'small' && (maxP < 3 || minP > 6)) return false;
      if (filters.groupSize === 'large' && maxP < 7) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = pkg.title.toLowerCase().includes(q);
      const matchCity = pkg.city.name.toLowerCase().includes(q);
      const matchDesc = pkg.description?.toLowerCase().includes(q) || false;
      if (!matchTitle && !matchCity && !matchDesc) return false;
    }

    return true;
  }).sort((a, b) => {
    if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
    if (sortBy === 'newest') return String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
    return (b.reviewCount || 0) - (a.reviewCount || 0); // popular default
  });

  const activeFilterCount =
    [filters.city, filters.tier, filters.duration, filters.groupSize].filter(Boolean).length;
  const visiblePackages = filteredPackages.slice(0, visibleCount);

  return (
    <div className="min-h-screen bg-[#FAF6ED] bg-tech-grid flex flex-col font-sans">
      <Header />

      {/* Modern Light Hero Strip - End-to-End Layout */}
      <section className="relative pt-12 pb-12 sm:pt-16 sm:pb-16 w-full px-4 sm:px-8 md:px-12 lg:px-16 xl:px-20 bg-[#FAF6ED] border-b border-[#E8DFD0] overflow-hidden bg-tech-grid">
        <div className="ambient-glow absolute inset-0 pointer-events-none" />
        <div className="relative w-full text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#123C2D]/5 border border-[#123C2D]/15 text-[#123C2D] text-xs font-semibold tracking-wider uppercase shadow-xs">
            <Compass className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Curated Tours by Verified Local Storytellers</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-gray-900 leading-tight">
            Discover Experiences Across{' '}
            <span className="bg-gradient-to-r from-[#123C2D] via-[#1a5540] to-[#B99550] bg-clip-text text-transparent">
              Pakistan
            </span>
          </h1>
          <p className="text-gray-600 max-w-3xl mx-auto text-sm sm:text-base leading-relaxed">
            Every journey tells a story. Choose your destination, meet your verified local guide, and experience Pakistan with authentic warmth, rich living history, and universal safety.
          </p>
        </div>
      </section>

      {/* Main Content Area - End-to-End Full Width Layout */}
      <main className="w-full px-4 sm:px-8 md:px-12 lg:px-16 xl:px-20 py-10 sm:py-14 flex-1 bg-[#FAF6ED] bg-tech-grid">
        <div className="grid grid-cols-1 lg:grid-cols-4 xl:grid-cols-5 gap-8 items-start">
          {/* Filters Sidebar — Desktop sticky; Mobile collapsible drawer */}
          <div className="hidden lg:block lg:col-span-1 xl:col-span-1 sticky top-24">
            <FilterSidebar
              filters={filters}
              onChange={handleFilterChange}
              onReset={handleResetFilters}
            />
          </div>

          {mobileFiltersOpen && (
            <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end">
              <div className="w-full max-w-sm bg-[#FAF6ED] h-full overflow-y-auto p-4 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between px-1">
                  <span className="font-serif text-lg font-bold text-[#123C2D]">Filter Experiences</span>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="p-2 rounded-full bg-white border border-gray-200 text-gray-700"
                    aria-label="Close filters"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <FilterSidebar
                  filters={filters}
                  onChange={handleFilterChange}
                  onReset={handleResetFilters}
                />
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-full py-3 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold"
                >
                  Show {filteredPackages.length} Experiences
                </button>
              </div>
            </div>
          )}

          {/* Results Grid */}
          <div className="lg:col-span-3 xl:col-span-4 space-y-6">
            {/* Top Interactive Search & Sort Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between pb-4 border-b border-[#E8DFD0] gap-4 bg-[#F3ECE0]/70 backdrop-blur-sm p-4 sm:p-5 rounded-2xl border border-[#E8DFD0] shadow-2xs">
              {/* Instant Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search by tour name, landmark, or keyword..."
                  className="w-full pl-10 pr-8 py-2.5 text-xs border border-gray-200 rounded-xl bg-white text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#B99550] focus:ring-1 focus:ring-[#B99550] shadow-xs transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => handleSearchChange('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Status, Mobile Filter Trigger, and Sort */}
              <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#123C2D] text-[#FAF6ED] text-xs font-bold"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5C585]" />
                  <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                </button>

                <span className="text-xs text-gray-600 font-medium">
                  <strong className="text-[#123C2D] font-bold">{filteredPackages.length}</strong> tours available
                </span>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-gray-500 font-medium hidden sm:inline">Sort:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => handleSortChange(e.target.value)}
                    className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-white text-gray-800 focus:outline-none focus:border-[#B99550] cursor-pointer font-medium shadow-xs"
                  >
                    <option value="popular">Most Popular</option>
                    <option value="rating">Highest Rated</option>
                    <option value="newest">Newest First</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Active Removable Filter Chips */}
            {(activeFilterCount > 0 || searchQuery.trim()) && (
              <div className="flex flex-wrap items-center gap-2">
                {filters.city && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, city: '' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123C2D] text-[#FAF6ED] text-xs font-semibold cursor-pointer"
                  >
                    <span>City: {filters.city}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {filters.tier && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, tier: '' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123C2D] text-[#FAF6ED] text-xs font-semibold cursor-pointer"
                  >
                    <span>Category: {filters.tier}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {filters.duration && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, duration: '' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123C2D] text-[#FAF6ED] text-xs font-semibold cursor-pointer"
                  >
                    <span>Duration: {filters.duration}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {filters.groupSize && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, groupSize: '' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123C2D] text-[#FAF6ED] text-xs font-semibold cursor-pointer"
                  >
                    <span>Group: {filters.groupSize}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-bold text-[#B99550] hover:underline px-2 cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}

            {/* Packages Grid - All Uniform Cards */}
            {visiblePackages.length > 0 ? (
              <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
                  {visiblePackages.map((pkg) => (
                    <PackageCard key={pkg.id} pkg={pkg} />
                  ))}
                </div>

                {visibleCount < filteredPackages.length && (
                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 12)}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#B99550]/50 text-[#123C2D] hover:bg-[#123C2D] hover:text-[#FAF6ED] text-xs font-bold shadow-xs transition cursor-pointer"
                    >
                      <span>
                        Load More Tours ({filteredPackages.length - visibleCount} remaining)
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Smart Zero-State Recovery Card */
              <div className="bg-white rounded-2xl p-10 sm:p-14 text-center border border-[#E8DFD0] space-y-4 shadow-sm">
                <div className="w-12 h-12 rounded-full bg-[#123C2D]/5 text-[#B99550] flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif text-xl font-bold text-[#123C2D]">
                    No tours match your current filter
                  </h3>
                  <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
                    We couldn&apos;t find matches for <strong className="text-gray-800">{searchQuery || filters.city || filters.tier}</strong>. Try clearing filters or explore one of our top destinations:
                  </p>
                </div>

                {/* Quick Recovery Shortcuts */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    onClick={() => handleFilterChange({ ...filters, city: 'lahore', tier: '' })}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#FAF6ED] border border-[#B99550]/40 text-[#123C2D] hover:bg-[#123C2D] hover:text-white transition"
                  >
                    📍 Lahore Heritage
                  </button>
                  <button
                    onClick={() => handleFilterChange({ ...filters, city: 'northern-pakistan', tier: '' })}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#FAF6ED] border border-[#B99550]/40 text-[#123C2D] hover:bg-[#123C2D] hover:text-white transition"
                  >
                    🏔️ Northern Pakistan
                  </button>
                  <button
                    onClick={() => handleFilterChange({ ...filters, city: '', tier: PackageTier.FOOD })}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#FAF6ED] border border-[#B99550]/40 text-[#123C2D] hover:bg-[#123C2D] hover:text-white transition"
                  >
                    🍲 Food & Culinary
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    onClick={handleResetFilters}
                    className="px-6 py-2.5 bg-[#123C2D] text-white text-xs font-bold rounded-xl hover:bg-[#1c5540] transition shadow-sm"
                  >
                    Reset All Filters
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF6ED]" />}>
      <ExploreContent />
    </Suspense>
  );
}
