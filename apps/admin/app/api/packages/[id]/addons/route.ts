import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/packages/${encodeURIComponent(id)}/addons`, {
    method: 'POST',
    errorLabel: 'Backend Package Add-ons API',
  });
}
