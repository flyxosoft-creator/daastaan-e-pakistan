import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/content/blog/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    errorLabel: 'Backend Content API',
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/content/blog/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    errorLabel: 'Backend Content API',
  });
}
