import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const headerAuth = req.headers.get('authorization');
  const cookieToken = req.cookies.get('dep_session')?.value;
  const auth = headerAuth || (cookieToken ? `Bearer ${cookieToken}` : null);

  if (!auth) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const res = await fetch(
      `${API_BASE_URL}/bookings/${encodeURIComponent(id)}/receipt.pdf`,
      { headers: { Authorization: auth }, cache: 'no-store' },
    );
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return NextResponse.json(json, { status: res.status });
    }
    const pdfBuffer = await res.arrayBuffer();
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Daastaan-Receipt-${id}.pdf"`,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Unable to generate receipt PDF' }, { status: 503 });
  }
}
