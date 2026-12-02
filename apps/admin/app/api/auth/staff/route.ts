import { NextRequest, NextResponse } from 'next/server';
import { proxyAdminRequest } from '@/lib/api-proxy';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

export async function GET(req: NextRequest) {
  return proxyAdminRequest(req, '/auth/admin/staff', {
    method: 'GET',
    errorLabel: 'Backend Admin Staff API',
  });
}

export async function POST(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action') || 'invite';
  if (action === 'accept-invite') {
    try {
      const body = await req.json();
      const res = await fetch(`${API_BASE_URL}/auth/admin/accept-invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      const out = NextResponse.json(json, { status: res.status });
      if (res.ok && json?.accessToken) {
        out.cookies.set('dep_admin_session', json.accessToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 7 * 24 * 60 * 60,
        });
      }
      return out;
    } catch {
      return NextResponse.json({ error: 'Admin invite service unreachable' }, { status: 503 });
    }
  }

  return proxyAdminRequest(req, '/auth/admin/invite', {
    method: 'POST',
    errorLabel: 'Backend Admin Invite API',
  });
}
