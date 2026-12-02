import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function POST(req: NextRequest) {
  return proxyAdminRequest(req, '/safety/check-in', {
    method: 'POST',
    errorLabel: 'Backend Safety API',
  });
}
