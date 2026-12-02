import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('mode') || 'preferences';
  if (mode === 'public-key') {
    return proxyWebRequest(req, '/notifications/push/public-key', {
      method: 'GET',
      requireAuth: false,
      errorLabel: 'Push Public Key API',
    });
  }
  return proxyWebRequest(req, '/notifications/push/preferences', {
    method: 'GET',
    requireAuth: true,
    errorLabel: 'Push Preferences API',
  });
}

export async function POST(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action') || 'subscribe';
  const target =
    action === 'unsubscribe'
      ? '/notifications/push/unsubscribe'
      : '/notifications/push/subscribe';

  return proxyWebRequest(req, target, {
    method: 'POST',
    requireAuth: true,
    errorLabel: 'Push Subscription API',
  });
}
