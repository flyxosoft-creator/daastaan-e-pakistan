import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

export async function GET(req: NextRequest) {
  try {
    const qs = req.nextUrl.search;
    const res = await fetch(`${API_BASE_URL}/guides/available${qs}`, {
      cache: 'no-store',
    });
    const json = await res.json().catch(() => []);
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: 'Unable to fetch available guides from API.' },
      { status: 503 },
    );
  }
}
