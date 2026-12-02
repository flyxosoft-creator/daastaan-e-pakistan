import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function GET(req: NextRequest) {
  return proxyWebRequest(req, '/referrals/my', {
    method: 'GET',
    requireAuth: true,
    errorLabel: 'Referrals API',
  });
}

export async function POST(req: NextRequest) {
  return proxyWebRequest(req, '/referrals/apply', {
    method: 'POST',
    requireAuth: true,
    errorLabel: 'Referrals API',
  });
}
