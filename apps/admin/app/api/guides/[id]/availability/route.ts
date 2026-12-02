import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/guides/${encodeURIComponent(id)}/availability`, {
    method: 'PUT',
    errorLabel: 'Backend Guides API',
  });
}
