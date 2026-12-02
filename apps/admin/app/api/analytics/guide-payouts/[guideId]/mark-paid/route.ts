import { NextRequest } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ guideId: string }> },
) {
  const { guideId } = await context.params;
  return proxyAdminRequest(
    req,
    `/analytics/guide-payouts/${encodeURIComponent(guideId)}/mark-paid`,
    {
      method: 'POST',
      errorLabel: 'Backend Guide Payouts API',
    },
  );
}
