import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/content/faq/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    errorLabel: 'Backend FAQ API',
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/content/faq/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    errorLabel: 'Backend FAQ API',
  });
}
