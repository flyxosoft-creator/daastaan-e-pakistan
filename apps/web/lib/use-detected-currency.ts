'use client';

import { useEffect, useState } from 'react';
import type { CurrencyCode } from '@/lib/currency';

const STORAGE_KEY_CURRENCY = 'dep_preferred_currency';
const CURRENCY_CHANGE_EVENT = 'dep:currency-change';

export function useDetectedCurrency(initialParam?: string | null) {
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    if (initialParam === 'GBP' || initialParam === 'USD' || initialParam === 'PKR') {
      return initialParam;
    }
    return 'USD';
  });

  useEffect(() => {
    const onCurrencySync = (e: Event) => {
      const next = (e as CustomEvent<CurrencyCode>).detail;
      if (next === 'GBP' || next === 'USD' || next === 'PKR') {
        setCurrency(next);
      }
    };
    window.addEventListener(CURRENCY_CHANGE_EVENT, onCurrencySync);
    return () => window.removeEventListener(CURRENCY_CHANGE_EVENT, onCurrencySync);
  }, []);

  useEffect(() => {
    if (initialParam === 'GBP' || initialParam === 'USD' || initialParam === 'PKR') {
      return;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CURRENCY);
      if (saved === 'GBP' || saved === 'USD' || saved === 'PKR') {
        setCurrency(saved);
        return;
      }
    } catch {
      // Ignore storage access restrictions
    }

    fetch('/api/currency/detect', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const c = data?.currency;
        if (c === 'GBP' || c === 'USD' || c === 'PKR') {
          setCurrency(c);
        }
      })
      .catch(() => {});
  }, [initialParam]);

  const updateCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    try {
      localStorage.setItem(STORAGE_KEY_CURRENCY, next);
    } catch {
      // Ignore storage errors
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<CurrencyCode>(CURRENCY_CHANGE_EVENT, { detail: next }));
    }
  };

  return [currency, updateCurrency] as const;
}
