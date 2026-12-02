import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  return proxyWebRequest(req, `/safety/track/${encodeURIComponent(token)}`, {
    method: 'GET',
    requireAuth: false,
    errorLabel: 'Public Safety Tracking API',
  });
}
