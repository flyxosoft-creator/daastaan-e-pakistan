import { permanentRedirect } from 'next/navigation';

export default async function LegacyPackageSlugRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  permanentRedirect(`/packages/${encodeURIComponent(slug)}`);
}
