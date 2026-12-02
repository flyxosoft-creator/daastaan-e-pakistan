import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function POST(req: NextRequest) {
  return proxyWebRequest(req, '/newsletter/subscribe', {
    method: 'POST',
    requireAuth: false,
    errorLabel: 'Newsletter API',
  });
}
