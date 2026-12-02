import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/guides/${encodeURIComponent(id)}`, {
    method: 'GET',
    errorLabel: 'Backend Guides API',
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/guides/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    errorLabel: 'Backend Guides API',
  });
}
