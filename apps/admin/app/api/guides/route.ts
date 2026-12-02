import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/guides', {
    method: 'GET',
    forwardQuery: true,
    errorLabel: 'Backend Guides API',
  });
}

export async function POST(req: NextRequest) {
  return proxyAdminRequest(req, '/guides', {
    method: 'POST',
    errorLabel: 'Backend Guides API',
  });
}
