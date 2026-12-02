import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyWebRequest(req, `/safety/trip/${encodeURIComponent(id)}`, {
    method: 'GET',
    requireAuth: true,
    errorLabel: 'Safety Telemetry API',
  });
}
