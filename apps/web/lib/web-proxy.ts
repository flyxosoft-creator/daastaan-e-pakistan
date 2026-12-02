import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

export function extractWebAuth(req: NextRequest): string | null {
  const headerAuth = req.headers.get('authorization');
  if (headerAuth) return headerAuth;
  const cookieToken = req.cookies.get('dep_session')?.value;
  return cookieToken ? `Bearer ${cookieToken}` : null;
}

export async function proxyWebRequest(
  req: NextRequest,
  backendPath: string,
  options?: {
    method?: string;
    requireAuth?: boolean;
    forwardQuery?: boolean;
    errorLabel?: string;
  },
): Promise<NextResponse> {
  const auth = extractWebAuth(req);
  if (options?.requireAuth && !auth) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const method = options?.method || req.method;
  const query = options?.forwardQuery ? req.nextUrl.search : '';
  const url = `${API_BASE_URL}${backendPath}${query}`;

  const body = ['POST', 'PUT', 'PATCH'].includes(method)
    ? await req.json().catch(() => ({}))
    : undefined;

  try {
    const res = await fetch(url, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth ? { Authorization: auth } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
    });

    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: `${options?.errorLabel || 'Backend API'} unreachable.` },
      { status: 503 },
    );
  }
}
