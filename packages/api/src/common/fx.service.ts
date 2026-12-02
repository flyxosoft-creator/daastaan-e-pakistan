import { Injectable, Logger } from '@nestjs/common';
import { SupportedCurrency } from '@prisma/client';

export interface FxRatesSnapshot {
  base: 'PKR';
  usdPerPkr: number;
  gbpPerPkr: number;
  pkrPerUsd: number;
  pkrPerGbp: number;
  fetchedAt: string;
  source: 'live-api' | 'env-fallback';
}

const DEFAULT_PKR_PER_USD = 280;
const DEFAULT_PKR_PER_GBP = 355;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class FxService {
  private readonly logger = new Logger(FxService.name);
  private cached: FxRatesSnapshot | null = null;
  private lastFetchMs = 0;

  private getFallbackRates(): FxRatesSnapshot {
    const pkrPerUsd = Number(process.env.FX_USD_PKR || DEFAULT_PKR_PER_USD);
    const pkrPerGbp = Number(process.env.FX_GBP_PKR || DEFAULT_PKR_PER_GBP);
    const safeUsd = Number.isFinite(pkrPerUsd) && pkrPerUsd > 0 ? pkrPerUsd : DEFAULT_PKR_PER_USD;
    const safeGbp = Number.isFinite(pkrPerGbp) && pkrPerGbp > 0 ? pkrPerGbp : DEFAULT_PKR_PER_GBP;

    return {
      base: 'PKR',
      usdPerPkr: Number((1 / safeUsd).toFixed(6)),
      gbpPerPkr: Number((1 / safeGbp).toFixed(6)),
      pkrPerUsd: safeUsd,
      pkrPerGbp: safeGbp,
      fetchedAt: new Date().toISOString(),
      source: 'env-fallback',
    };
  }

  async getRates(): Promise<FxRatesSnapshot> {
    const now = Date.now();
    if (this.cached && now - this.lastFetchMs < ONE_DAY_MS) {
      return this.cached;
    }

    const feedUrl = process.env.FX_API_URL || 'https://open.er-api.com/v6/latest/PKR';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(feedUrl, { signal: controller.signal });
      clearTimeout(timeout);

      const json: any = await res.json().catch(() => null);
      const usdPerPkr = Number(json?.rates?.USD);
      const gbpPerPkr = Number(json?.rates?.GBP);
      if (res.ok && usdPerPkr > 0 && gbpPerPkr > 0) {
        this.cached = {
          base: 'PKR',
          usdPerPkr,
          gbpPerPkr,
          pkrPerUsd: Number((1 / usdPerPkr).toFixed(2)),
          pkrPerGbp: Number((1 / gbpPerPkr).toFixed(2)),
          fetchedAt: new Date().toISOString(),
          source: 'live-api',
        };
        this.lastFetchMs = now;
        return this.cached;
      }
    } catch {
      this.logger.debug('FX API unavailable; using configured fallback FX rates');
    }

    this.cached = this.getFallbackRates();
    this.lastFetchMs = now;
    return this.cached;
  }

  async convertPkrPaisaToMinorUnits(
    totalPkrPaisa: number,
    currency: SupportedCurrency,
  ): Promise<number> {
    if (totalPkrPaisa <= 0) return 0;
    if (currency === SupportedCurrency.PKR) {
      return Math.round(totalPkrPaisa);
    }
    const rates = await this.getRates();
    const rate =
      currency === SupportedCurrency.USD ? rates.pkrPerUsd : rates.pkrPerGbp;
    return Math.max(50, Math.round(totalPkrPaisa / rate));
  }
}
