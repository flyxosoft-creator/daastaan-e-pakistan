import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

export function getAdminToken(req: NextRequest): string | null {
  return req.cookies.get('dep_admin_session')?.value || null;
}

export async function proxyAdminRequest(
  req: NextRequest,
  backendPath: string,
  options?: {
    method?: string;
    forwardQuery?: boolean;
    body?: unknown;
    errorLabel?: string;
  },
): Promise<NextResponse> {
  const token = getAdminToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const method = options?.method || req.method;
  const query = options?.forwardQuery ? req.nextUrl.search : '';
  const url = `${API_BASE_URL}${backendPath}${query}`;

  let payload = options?.body;
  if (payload === undefined && ['POST', 'PUT', 'PATCH'].includes(method)) {
    payload = await req.json().catch(() => ({}));
  }

  try {
    const res = await fetch(url, {
      method,
      headers: {
        ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      },
      ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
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
