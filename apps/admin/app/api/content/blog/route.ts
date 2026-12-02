import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/content/blog/admin/all', {
    method: 'GET',
    errorLabel: 'Backend Content API',
  });
}

export async function POST(req: NextRequest) {
  return proxyAdminRequest(req, '/content/blog', {
    method: 'POST',
    errorLabel: 'Backend Content API',
  });
}
