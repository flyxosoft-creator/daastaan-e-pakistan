import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/promo-codes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    errorLabel: 'Backend Promo Codes API',
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/promo-codes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    errorLabel: 'Backend Promo Codes API',
  });
}
