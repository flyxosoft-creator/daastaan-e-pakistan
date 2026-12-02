import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/bookings', {
    method: 'GET',
    forwardQuery: true,
    errorLabel: 'Backend Bookings API',
  });
}
