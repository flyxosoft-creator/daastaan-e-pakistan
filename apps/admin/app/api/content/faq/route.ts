import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/content/faq/admin/all', {
    method: 'GET',
    errorLabel: 'Backend FAQ API',
  });
}

export async function POST(req: NextRequest) {
  return proxyAdminRequest(req, '/content/faq', {
    method: 'POST',
    errorLabel: 'Backend FAQ API',
  });
}
