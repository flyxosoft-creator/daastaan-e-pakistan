import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

function extractAuthHeader(req: NextRequest): string | null {
  const headerAuth = req.headers.get('authorization');
  if (headerAuth) return headerAuth;
  const cookieToken = req.cookies.get('dep_session')?.value;
  return cookieToken ? `Bearer ${cookieToken}` : null;
}

export async function GET(req: NextRequest) {
  const auth = extractAuthHeader(req);
  if (!auth) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const res = await fetch(`${API_BASE_URL}/bookings/my`, {
      headers: { Authorization: auth },
      cache: 'no-store',
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: 'Backend Bookings API unreachable.' },
      { status: 503 },
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = extractAuthHeader(req);
  if (!auth) {
    return NextResponse.json({ error: 'Please sign in before creating a reservation.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const res = await fetch(`${API_BASE_URL}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: auth,
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: 'Backend Bookings API unreachable.' },
      { status: 503 },
    );
  }
}
