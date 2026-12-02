import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function POST(req: NextRequest) {
  return proxyWebRequest(req, '/safety/location', {
    method: 'POST',
    requireAuth: true,
    errorLabel: 'Safety Location API',
  });
}
