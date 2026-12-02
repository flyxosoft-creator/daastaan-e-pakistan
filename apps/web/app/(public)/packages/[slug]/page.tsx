import type { Metadata } from 'next';
import { PackageDetailClient } from '@/components/catalog/package-detail-client';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

async function fetchLivePackage(slug: string) {
  try {
    const res = await fetch(`${API_BASE_URL}/packages/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pkg = await fetchLivePackage(slug);

  const title = pkg?.seoTitle || pkg?.title || 'Guided Experience — Daastaan-e-Pakistan';
  const description =
    pkg?.seoDescription ||
    pkg?.description?.slice(0, 155) ||
    'Book vetted heritage, culinary, and mountain tours across Pakistan with live Universal Safety tracking.';
  const ogImage = pkg?.images?.[0] || '/og-image.jpg';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: ogImage }],
    },
  };
}

export default async function PackageDetailRoutePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const initialPkg = await fetchLivePackage(slug);
  return <PackageDetailClient slug={slug} initialPkg={initialPkg} />;
}
