import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function POST(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action') || 'setup';
  const valid = action === 'enable' || action === 'disable' ? action : 'setup';
  return proxyAdminRequest(req, `/auth/admin/2fa/${valid}`, {
    method: 'POST',
    errorLabel: 'Backend Admin 2FA API',
  });
}
