import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { BookOpen, Clock, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Stories & Journal',
  description:
    'Cultural stories, heritage dispatches, and insider notes from certified local storytellers across Pakistan.',
};

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

const FALLBACK_POSTS = [
  {
    slug: 'inside-lahores-thirteen-ancient-gates',
    title: 'Inside Lahore’s Thirteen Ancient Gates: A Morning Walk Through History',
    excerpt:
      'From the carved wooden balconies of Kashmiri Bazaar to the indigo tilework of Wazir Khan Mosque, trace 2,000 years of living heritage.',
    category: 'Cultural Heritage',
    readTimeMin: 6,
    coverImage: '/images/hero-lahore.jpg',
    publishedAt: '2026-11-12',
  },
  {
    slug: 'solo-female-travel-pakistan-safety-checklist',
    title: 'Solo Female Travel in Pakistan: Practical Tips & Our Universal Safety Layer',
    excerpt:
      'How vetted storytellers, 3-step check-ins, and live GPS emergency links give women and diaspora visitors confident peace of mind.',
    category: 'Safety & Readiness',
    readTimeMin: 5,
    coverImage: '/images/card-culture-traditions.jpg',
    publishedAt: '2026-11-18',
  },
  {
    slug: 'late-night-chai-gawalmandi-lakshmi-chowk',
    title: 'Midnight Tawa & Pink Kashmiri Chai: Eating Well in Old Lahore',
    excerpt:
      'An honest guide to Lahore’s iconic food streets, hygiene standards, and the dishes you should never skip.',
    category: 'Food Trail',
    readTimeMin: 4,
    coverImage: '/images/discover-culture-traditions.jpg',
    publishedAt: '2026-11-25',
  },
];

async function getPublishedPosts() {
  try {
    const res = await fetch(`${API_BASE_URL}/content/blog`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return FALLBACK_POSTS;
    const data = await res.json();
    return Array.isArray(data) && data.length > 0 ? data : FALLBACK_POSTS;
  } catch {
    return FALLBACK_POSTS;
  }
}

export default async function BlogIndexPage() {
  const posts = await getPublishedPosts();

  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />

      <section className="pt-28 pb-12 px-4 bg-[#FAF6ED] border-b border-[#E8DFD0] bg-tech-grid">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#123C2D]/5 border border-[#123C2D]/10 text-[#123C2D] text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5 text-[#B99550]" />
            <span>Daastaan Journal</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#123C2D]">
            Stories From the Ground
          </h1>
          <p className="text-sm sm:text-base text-gray-600 max-w-2xl mx-auto">
            Dispatches on Pakistani heritage, culinary traditions, and safe solo exploration curated by our verified guide community.
          </p>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex-1 w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {posts.map((post: any) => (
            <Link
              key={post.slug}
              href={`/blog/${encodeURIComponent(post.slug)}`}
              className="group bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col"
            >
              <div className="h-52 overflow-hidden bg-gray-100">
                <img
                  src={post.coverImage || '/images/hero-lahore.jpg'}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#B99550]">
                    <span>{post.category}</span>
                    <span className="inline-flex items-center gap-1 text-gray-400">
                      <Clock className="w-3 h-3" /> {post.readTimeMin || 5} min
                    </span>
                  </div>
                  <h2 className="font-serif text-xl font-bold text-[#123C2D] group-hover:text-[#B99550] transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
                    {post.excerpt}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#123C2D]">
                  <span>Read Story</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#B99550] group-hover:translate-x-1 transition-transform" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
