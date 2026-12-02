import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/reviews/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    errorLabel: 'Backend Reviews API',
  });
}
