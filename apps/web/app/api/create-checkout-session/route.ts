import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    return NextResponse.json(
      { error: 'Stripe secret key is not configured on the server.' },
      { status: 503 },
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const bookingId = body.bookingId ? String(body.bookingId) : '';
    if (!bookingId) {
      return NextResponse.json(
        { error: 'bookingId is required to create a checkout session.' },
        { status: 400 },
      );
    }

    const targetCurrency = (body.currency || 'usd').toLowerCase();
    const amountMinorUnits = Number(body.amountMinorUnits);
    const hasValidAmount = Number.isFinite(amountMinorUnits) && amountMinorUnits >= 50;
    if (!hasValidAmount) {
      return NextResponse.json(
        { error: 'Valid minor-unit amount (>= 50) is required.' },
        { status: 400 },
      );
    }

    const tourTitle = body.packageTitle || 'Daastaan-e-Pakistan Experience';
    const guests = body.partySize ? ` (${body.partySize} Guests)` : '';

    const origin =
      req.headers.get('origin') ||
      req.headers.get('referer')?.replace(/\/[^\/]*$/, '') ||
      process.env.NEXT_PUBLIC_WEB_URL ||
      'http://localhost:3000';

    const params = new URLSearchParams({
      ui_mode: 'form',
      mode: 'payment',
      billing_address_collection: 'auto',
      'phone_number_collection[enabled]': 'false',
      'automatic_tax[enabled]': 'false',
      submit_type: 'auto',
      'metadata[bookingId]': bookingId,
      'payment_intent_data[metadata][bookingId]': bookingId,
      return_url: `${origin}/booking/${encodeURIComponent(bookingId)}/success?payment_success=true&session_id={CHECKOUT_SESSION_ID}`,
    });

    params.append('line_items[0][price_data][currency]', targetCurrency);
    params.append(
      'line_items[0][price_data][unit_amount]',
      Math.round(amountMinorUnits).toString(),
    );
    params.append(
      'line_items[0][price_data][product_data][name]',
      `${tourTitle}${guests}`,
    );
    params.append('line_items[0][quantity]', '1');

    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Stripe-Version': '2026-03-25.dahlia',
      },
      body: params,
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Stripe session creation failed' },
        { status: response.status },
      );
    }

    return NextResponse.json({
      client_secret: data.client_secret,
      sessionId: data.id,
      bookingId,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Internal error initializing Stripe checkout' },
      { status: 500 },
    );
  }
}
