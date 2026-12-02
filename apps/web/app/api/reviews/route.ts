import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function GET(req: NextRequest) {
  return proxyWebRequest(req, '/reviews/featured', {
    method: 'GET',
    forwardQuery: true,
    errorLabel: 'Reviews API',
  });
}

export async function POST(req: NextRequest) {
  return proxyWebRequest(req, '/reviews', {
    method: 'POST',
    requireAuth: true,
    errorLabel: 'Reviews API',
  });
}
