import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/analytics/guide-payouts', {
    method: 'GET',
    errorLabel: 'Backend Guide Payouts API',
  });
}
