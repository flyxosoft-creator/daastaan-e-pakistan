import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'daastaan-e-pakistan-web',
    timestamp: new Date().toISOString(),
  });
}
