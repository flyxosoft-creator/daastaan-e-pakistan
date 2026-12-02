import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(req, `/safety/guide/${encodeURIComponent(id)}/access-link`, {
    method: 'POST',
    errorLabel: 'Backend Safety API',
  });
}
