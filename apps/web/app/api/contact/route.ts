import { NextRequest } from 'next/server';
import { proxyWebRequest } from '@/lib/web-proxy';

export async function POST(req: NextRequest) {
  return proxyWebRequest(req, '/content/contact', {
    method: 'POST',
    requireAuth: false,
    errorLabel: 'Contact API',
  });
}
