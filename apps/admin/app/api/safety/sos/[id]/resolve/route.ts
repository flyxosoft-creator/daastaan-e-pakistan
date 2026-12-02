import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/safety/sos/${encodeURIComponent(id)}/resolve`, {
    method: 'PATCH',
    errorLabel: 'Backend Safety API',
  });
}
