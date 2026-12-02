import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/packages/admin/all', {
    method: 'GET',
    forwardQuery: true,
    errorLabel: 'Backend Packages API',
  });
}

export async function POST(req: NextRequest) {
  return proxyAdminRequest(req, '/packages', {
    method: 'POST',
    errorLabel: 'Backend Packages API',
  });
}
