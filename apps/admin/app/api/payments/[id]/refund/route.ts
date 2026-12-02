import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/payments/${encodeURIComponent(id)}/refund`, {
    method: 'POST',
    errorLabel: 'Backend Payments API',
  });
}
