import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/newsletter/subscribers', {
    method: 'GET',
    forwardQuery: true,
    errorLabel: 'Backend Newsletter API',
  });
}
