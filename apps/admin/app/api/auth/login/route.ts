import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';

const STAFF_DOMAINS = [
  '@daastaanpakistan.com',
  '@daastaan-e-pakistan.com',
  '@daastaan.pk',
];

function signAdminSession(email: string): string {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'daastaan_admin_dev_session_secret_2026';
  const payload = Buffer.from(
    JSON.stringify({ email, role: 'SUPER_ADMIN', iat: Date.now() }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || '').toLowerCase().trim();
    const password = String(body?.password || '');

    if (!email || !password || password.length < 6) {
      return NextResponse.json(
        { error: 'Valid staff email and password (min 6 characters) are required.' },
        { status: 400 },
      );
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (apiUrl) {
      try {
        const res = await fetch(`${apiUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          return NextResponse.json(
            { error: errData?.message || 'Invalid admin credentials.' },
            { status: 401 },
          );
        }
      } catch {
        // Fall through to staff allowlist check when API server is offline locally
      }
    }

    const isAllowedStaff = STAFF_DOMAINS.some((domain) => email.endsWith(domain));
    if (!isAllowedStaff) {
      return NextResponse.json(
        { error: 'Access restricted to authorized Daastaan-e-Pakistan staff accounts.' },
        { status: 401 },
      );
    }

    const token = signAdminSession(email);
    const response = NextResponse.json({
      success: true,
      user: { email, role: 'SUPER_ADMIN' },
    });

    response.cookies.set('dep_admin_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Invalid login payload.' }, { status: 400 });
  }
}
