import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

function signDevToken(email: string): string {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'daastaan_admin_dev_session_secret_2026';
  const payload = Buffer.from(
    JSON.stringify({ email, role: 'SUPER_ADMIN', isAdmin: true, iat: Date.now() }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || '').toLowerCase().trim();
    const password = String(body?.password || '');
    const totpCode = body?.totpCode ? String(body.totpCode).trim() : undefined;

    if (!email || !password || password.length < 6) {
      return NextResponse.json(
        { error: 'Valid staff email and password (min 6 characters) are required.' },
        { status: 400 },
      );
    }

    let apiResponse: Response | null = null;
    try {
      apiResponse = await fetch(`${API_BASE_URL}/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(totpCode ? { totpCode } : {}) }),
      });
    } catch {
      apiResponse = null;
    }

    if (apiResponse) {
      const payload = await apiResponse.json().catch(() => ({}));
      if (!apiResponse.ok) {
        return NextResponse.json(
          { error: payload?.error?.message || payload?.message || 'Invalid admin credentials.' },
          { status: apiResponse.status },
        );
      }

      const data = payload?.data || payload;
      const accessToken = data?.accessToken;
      const admin = data?.admin;

      if (!accessToken || !admin) {
        return NextResponse.json(
          { error: 'Authentication server returned an invalid token payload.' },
          { status: 502 },
        );
      }

      const res = NextResponse.json({ success: true, user: admin });
      res.cookies.set('dep_admin_session', accessToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60, // FR-137: 60-minute session timeout
      });
      return res;
    }

    // Strict fail-closed behavior in production: never fall back when API is unreachable
    if (
      process.env.NODE_ENV === 'production' ||
      process.env.ENABLE_DEV_ADMIN_BYPASS !== 'true'
    ) {
      return NextResponse.json(
        {
          error:
            'Admin authentication API is unreachable. Ensure the backend API & database are running.',
        },
        { status: 503 },
      );
    }

    // Explicit opt-in local development offline bypass ONLY
    if (!email.endsWith('@daastaanpakistan.com') && !email.endsWith('@daastaan-e-pakistan.com')) {
      return NextResponse.json(
        { error: 'Access restricted to authorized staff accounts.' },
        { status: 401 },
      );
    }

    const res = NextResponse.json({
      success: true,
      user: { email, role: 'SUPER_ADMIN', devBypass: true },
    });
    res.cookies.set('dep_admin_session', signDevToken(email), {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid login payload.' }, { status: 400 });
  }
}
