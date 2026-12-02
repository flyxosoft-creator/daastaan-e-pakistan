import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/promo-codes', {
    method: 'GET',
    errorLabel: 'Backend Promo Codes API',
  });
}

export async function POST(req: NextRequest) {
  return proxyAdminRequest(req, '/promo-codes', {
    method: 'POST',
    errorLabel: 'Backend Promo Codes API',
  });
}
