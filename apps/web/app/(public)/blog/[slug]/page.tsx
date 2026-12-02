import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ArrowLeft, Clock } from 'lucide-react';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

const FALLBACK_ARTICLES: Record<string, any> = {
  'inside-lahores-thirteen-ancient-gates': {
    title: 'Inside Lahore’s Thirteen Ancient Gates: A Morning Walk Through History',
    category: 'Cultural Heritage',
    readTimeMin: 6,
    coverImage: '/images/hero-lahore.jpg',
    excerpt: 'From Kashmiri Bazaar to Wazir Khan Mosque, trace 2,000 years of living heritage.',
    content:
      'Entering Androon Lahore through Delhi Gate in the early morning offers a glimpse into centuries-old crafts, spice trading, and Mughal artistry before the midday rush. Walk with a verified storyteller to unlock private rooftops, artisan workshops, and restored shahi hammams.',
  },
  'solo-female-travel-pakistan-safety-checklist': {
    title: 'Solo Female Travel in Pakistan: Practical Tips & Our Universal Safety Layer',
    category: 'Safety & Readiness',
    readTimeMin: 5,
    coverImage: '/images/card-culture-traditions.jpg',
    excerpt: 'Verified guides, 3-step check-ins, and live GPS sharing built for confidence.',
    content:
      'Every Daastaan booking supports our optional Universal Safety Layer: encrypted emergency contacts, 60-second Web Geolocation telemetry during active experiences, 3 mandatory guide check-ins monitored by operations, and one-touch SOS alerting.',
  },
  'late-night-chai-gawalmandi-lakshmi-chowk': {
    title: 'Midnight Tawa & Pink Kashmiri Chai: Eating Well in Old Lahore',
    category: 'Food Trail',
    readTimeMin: 4,
    coverImage: '/images/discover-culture-traditions.jpg',
    excerpt: 'An insider guide to Lahore’s legendary food streets.',
    content:
      'Gawalmandi and Lakshmi Chowk come alive after dusk. Accompanied by local culinary guides, visitors sample piping-hot karahi, tandoor breads, and saffron-cardamom Kashmiri chai from established multi-generational kitchens.',
  },
};

async function fetchArticle(slug: string) {
  try {
    const res = await fetch(`${API_BASE_URL}/content/blog/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 },
    });
    if (res.ok) return await res.json();
  } catch {}
  return FALLBACK_ARTICLES[slug] || null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchArticle(slug);
  if (!post) return { title: 'Story Not Found' };
  return {
    title: post.seoTitle || post.title,
    description: post.seoDesc || post.excerpt,
    openGraph: {
      title: post.seoTitle || post.title,
      description: post.seoDesc || post.excerpt,
      images: [{ url: post.coverImage || '/og-image.jpg' }],
    },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await fetchArticle(slug);
  if (!post) notFound();

  return (
    <div className="min-h-screen bg-[#FAF6ED] flex flex-col font-sans">
      <Header />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-28 flex-1 w-full space-y-6">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#123C2D] hover:text-[#B99550]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Journal</span>
        </Link>

        <article className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-md">
          {post.coverImage && (
            <img
              src={post.coverImage}
              alt={post.title}
              className="w-full h-64 sm:h-80 object-cover"
            />
          )}
          <div className="p-6 sm:p-10 space-y-5">
            <div className="flex items-center gap-4 text-xs font-bold text-[#B99550] uppercase tracking-wider">
              <span>{post.category}</span>
              <span className="inline-flex items-center gap-1 text-gray-400">
                <Clock className="w-3.5 h-3.5" /> {post.readTimeMin || 5} min read
              </span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#123C2D] leading-tight">
              {post.title}
            </h1>
            <p className="text-sm text-gray-600 italic border-l-2 border-[#B99550] pl-4">
              {post.excerpt}
            </p>
            <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed whitespace-pre-line pt-2">
              {post.content}
            </div>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
