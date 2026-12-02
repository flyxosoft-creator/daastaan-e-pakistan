import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

export async function GET(req: NextRequest) {
  const country =
    req.headers.get('x-vercel-ip-country') ||
    req.headers.get('cf-ipcountry') ||
    '';
  const acceptLang = req.headers.get('accept-language') || '';

  const upperCountry = country.toUpperCase();
  let detectedCurrency: 'PKR' | 'USD' | 'GBP' = 'USD';

  if (upperCountry === 'GB' || upperCountry === 'UK' || acceptLang.includes('en-GB')) {
    detectedCurrency = 'GBP';
  } else if (upperCountry === 'PK' || acceptLang.includes('-PK')) {
    detectedCurrency = 'PKR';
  }

  let fxRates = null;
  try {
    const res = await fetch(`${API_BASE_URL}/analytics/fx-rates`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) fxRates = await res.json();
  } catch {
    fxRates = null;
  }

  return NextResponse.json({
    country: upperCountry || 'UNKNOWN',
    currency: detectedCurrency,
    fxRates,
  });
}
