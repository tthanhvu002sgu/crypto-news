import { finiteNumber } from './leverageStressEngine.js';

export const ADL_VENUES = ['Binance', 'Bybit'];
export const ADL_BASIS_THRESHOLD_PCT = -0.25;
export const ADL_OI_THRESHOLD_PCT = -5;
const WINDOW_MS = 15 * 60_000;
const DAY_MS = 96 * WINDOW_MS;
const QUOTE_MAX_AGE_MS = 3 * 60_000;

export function buildAdlStress(quotes, histories, now) {
  const end = Math.floor((now - 2 * 60_000) / WINDOW_MS) * WINDOW_MS;
  const venues = ADL_VENUES.map((code) => {
    const quote = quotes[code];
    const index = finiteNumber(quote?.indexPrice);
    const last = finiteNumber(quote?.lastPrice);
    const quoteAge = now - quote?.timestamp;
    const basisPct = index > 0 && last > 0 && quoteAge >= -30_000 && quoteAge <= QUOTE_MAX_AGE_MS
      ? 100 * (last - index) / index : null;
    const history = histories[code] ?? [];
    const startBtc = history.find(({ timestamp }) => timestamp === end - DAY_MS)?.value;
    const endBtc = history.find(({ timestamp }) => timestamp === end)?.value;
    const oiDeltaPct = startBtc > 0 && endBtc > 0 ? 100 * (endBtc - startBtc) / startBtc : null;
    const ready = basisPct !== null && oiDeltaPct !== null;
    const stress = ready && basisPct <= ADL_BASIS_THRESHOLD_PCT && oiDeltaPct <= ADL_OI_THRESHOLD_PCT;
    return { code, basisPct, oiDeltaPct, ready, stress };
  });
  const coverage = venues.filter(({ ready }) => ready).length;
  const status = venues.some(({ stress }) => stress) ? 'ADL_STRESS'
    : coverage === 0 ? 'INSUFFICIENT_DATA'
      : coverage < ADL_VENUES.length ? 'PARTIAL' : 'NO_SIGNAL';
  return { status, venues, end };
}
