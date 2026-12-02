import { NextRequest, NextResponse } from 'next/server';
import { extractWebAuth } from '@/lib/web-proxy';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

export async function POST(req: NextRequest) {
  const auth = extractWebAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const res = await fetch(`${API_BASE_URL}/content/media/upload`, {
      method: 'POST',
      headers: { Authorization: auth },
      body: formData,
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach media upload service.' },
      { status: 503 },
    );
  }
}
