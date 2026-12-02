import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ addonId: string }> },
) {
  const { addonId } = await context.params;
  return proxyAdminRequest(req, `/packages/addons/${encodeURIComponent(addonId)}`, {
    method: 'PATCH',
    errorLabel: 'Backend Package Add-ons API',
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ addonId: string }> },
) {
  const { addonId } = await context.params;
  return proxyAdminRequest(req, `/packages/addons/${encodeURIComponent(addonId)}`, {
    method: 'DELETE',
    errorLabel: 'Backend Package Add-ons API',
  });
}
