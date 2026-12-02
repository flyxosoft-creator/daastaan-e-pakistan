import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function POST(req: NextRequest) {
  return proxyWebRequest(req, '/safety/sos', {
    method: 'POST',
    requireAuth: true,
    errorLabel: 'Safety SOS API',
  });
}
