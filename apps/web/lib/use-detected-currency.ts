'use client';

import { useEffect, useState } from 'react';
import type { CurrencyCode } from '@/lib/currency';

const STORAGE_KEY_CURRENCY = 'dep_preferred_currency';

export function useDetectedCurrency(initialParam?: string | null) {
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    if (initialParam === 'GBP' || initialParam === 'USD' || initialParam === 'PKR') {
      return initialParam;
    }
    return 'USD';
  });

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
  };

  return [currency, updateCurrency] as const;
}
