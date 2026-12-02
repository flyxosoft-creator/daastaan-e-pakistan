import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/reviews/${encodeURIComponent(id)}/moderate`, {
    method: 'PATCH',
    errorLabel: 'Backend Reviews API',
  });
}
