'use client';

import React, { useEffect, useRef, useState } from 'react';

interface StripeEmbeddedFormProps {
  bookingId: string;
  amountMinorUnits: number;
  currency: 'USD' | 'GBP';
  packageTitle: string;
  partySize: number;
}

declare global {
  interface Window {
    Stripe?: any;
  }
}

const appearance = {
  theme: 'stripe',
  labels: 'auto',
  inputs: 'spaced',
  variables: {
    borderRadius: '4px',
    colorBackground: '#ffffff',
    colorDanger: '#df1b41',
    colorPrimary: '#0570de',
    colorSuccess: '#00c853',
    colorText: '#30313d',
    fontFamily: 'default',
    fontSizeBase: '16px',
    spacingUnit: '4px',
  },
};

export function StripeEmbeddedForm({
  bookingId,
  amountMinorUnits,
  currency,
  packageTitle,
  partySize,
}: StripeEmbeddedFormProps) {
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (mountedRef.current || !bookingId) return;
    mountedRef.current = true;

    async function initCheckout() {
      try {
        const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
        if (!publishableKey) {
          throw new Error(
            'Stripe publishable key (NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) is not configured.',
          );
        }

        if (!window.Stripe) {
          await new Promise<void>((resolve, reject) => {
            const existingScript = document.querySelector(
              'script[src="https://js.stripe.com/dahlia/stripe.js"]',
            );
            if (existingScript && window.Stripe) {
              resolve();
              return;
            }
            if (existingScript) {
              existingScript.addEventListener('load', () => resolve());
              existingScript.addEventListener('error', () =>
                reject(new Error('Failed to load Stripe.js')),
              );
            } else {
              const script = document.createElement('script');
              script.src = 'https://js.stripe.com/dahlia/stripe.js';
              script.async = true;
              script.onload = () => resolve();
              script.onerror = () =>
                reject(new Error('Failed to load Stripe.js from js.stripe.com'));
              document.head.appendChild(script);
            }
          });
        }

        if (!window.Stripe) {
          throw new Error('Stripe.js object unavailable after loading.');
        }

        const stripe = window.Stripe(publishableKey);

        const res = await fetch('/api/create-checkout-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId,
            amountMinorUnits,
            currency: currency.toLowerCase(),
            packageTitle,
            partySize,
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || `HTTP ${res.status} from create-checkout-session`);
        }

        if (!data.client_secret) {
          throw new Error('No client_secret returned from server.');
        }

        const checkout = stripe.initCheckoutFormSdk({
          clientSecret: data.client_secret,
          appearance,
        });

        const form = checkout.createForm({ layout: 'expanded' });
        form.mount('#checkout-form');

        const loadActionsResult = await checkout.loadActions();
        if (loadActionsResult.type === 'success') {
          form.on('confirm', async (event: any) => {
            try {
              setErrorMessage(null);
              const result = await loadActionsResult.actions.confirm({
                formConfirmEvent: event,
              });
              if (result?.error) {
                setErrorMessage(
                  result.error.message ||
                    'Payment confirmation failed. Please check your payment details.',
                );
              } else if (result?.type === 'success' || !result?.error) {
                window.location.href = `/booking/${encodeURIComponent(bookingId)}/success?payment_success=true`;
              }
            } catch (error: any) {
              setErrorMessage(
                error?.message || 'Payment failed. Please verify your card details.',
              );
            }
          });
        }

        setLoading(false);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to initialize payment form');
        setLoading(false);
      }
    }

    initCheckout();
  }, [bookingId, amountMinorUnits, currency, packageTitle, partySize]);

  return (
    <div className="space-y-4">
      {loading && (
        <div className="p-6 text-center text-xs text-gray-500 animate-pulse bg-gray-50 rounded-xl border border-gray-200">
          Initializing secure Stripe checkout form...
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          <strong>Notice:</strong> {errorMessage}
        </div>
      )}

      <div id="checkout-form" className="min-h-[200px]" />
    </div>
  );
}
