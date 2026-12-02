import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(
    req,
    `/bookings/${encodeURIComponent(id)}/assign-guide`,
    {
      method: 'PATCH',
      errorLabel: 'Backend Bookings API',
    },
  );
}
