import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/analytics/dashboard', {
    method: 'GET',
    forwardQuery: true,
    errorLabel: 'Backend Analytics API',
  });
}
