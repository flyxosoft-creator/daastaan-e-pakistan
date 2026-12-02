import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/packages/admin/${encodeURIComponent(id)}`, {
    method: 'GET',
    errorLabel: 'Backend Packages API',
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/packages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    errorLabel: 'Backend Packages API',
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/packages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    errorLabel: 'Backend Packages API',
  });
}
