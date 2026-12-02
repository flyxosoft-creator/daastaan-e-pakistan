import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/safety/active-trips', {
    method: 'GET',
    errorLabel: 'Backend Safety API',
  });
}
