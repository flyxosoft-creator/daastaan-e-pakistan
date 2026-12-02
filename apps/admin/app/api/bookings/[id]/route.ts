import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/bookings/admin/${encodeURIComponent(id)}`, {
    method: 'GET',
    errorLabel: 'Backend Bookings API',
  });
}
