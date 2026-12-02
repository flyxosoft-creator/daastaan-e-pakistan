import { redirect } from 'next/navigation';

export default async function LegacyTrackRedirect({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  redirect(`/safety/track/${encodeURIComponent(token)}`);
}
