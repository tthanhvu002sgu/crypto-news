import axios from 'axios';
import { getFredCsvObservation } from './api.js';
import { buildCryptoCarry, normalizeCarryQuote, normalizeCarryTreasury, rankCarryFutures } from './cryptoCarryEngine.js';
import bundledTreasury from '../data/treasury3m.json' with { type: 'json' };
import { GITHUB_RAW_BASE } from './scannerConfig.js';
import { fetchCached } from '../utils/cache.js';

const DERIBIT_PUBLIC = 'https://www.deribit.com/api/v2/public';
const HOUR_MS = 3_600_000;
export const CRYPTO_CARRY_REFRESH_MS = 60_000;
let pending = null;

async function getDeribitMarket(method, params) {
  const { data } = await axios.get(`${DERIBIT_PUBLIC}/${method}`, { params, timeout: 6000 });
  return data?.result ?? null;
}

async function getDatedQuote() {
  const instruments = await fetchCached('btc_carry_deribit_instruments_v1', async () => {
    const result = await getDeribitMarket('get_instruments', { currency: 'BTC', kind: 'future', expired: false });
    return Array.isArray(result) && result.length ? result : null;
  }, HOUR_MS, null, null, false, 6 * HOUR_MS);

  const candidates = rankCarryFutures(instruments, Date.now());
  const quotes = await Promise.allSettled(candidates.map(
    ({ instrument }) => getDeribitMarket('ticker', { instrument_name: instrument }),
  ));
  const now = Date.now();
  for (const [index, result] of quotes.entries()) {
    if (result.status !== 'fulfilled') continue;
    const quote = normalizeCarryQuote(candidates[index], result.value, now);
    if (quote) return quote;
  }
  return null;
}

export async function getTreasury() {
  if (typeof window === 'undefined') return getFredCsvObservation('DGS3MO');
  const snapshotUrl = `${GITHUB_RAW_BASE}/HEAD/src/data/treasury3m.json`;
  const sources = window.location.hostname.endsWith('.github.io')
    ? [snapshotUrl] : ['/api/treasury-3m', snapshotUrl];
  for (const url of sources) {
    try {
      const { data } = await axios.get(url, { timeout: 8000 });
      if (Number.isFinite(data?.value) && normalizeCarryTreasury(data, Date.now())) return data;
    } catch {
      // Continue to the next dated FRED observation.
    }
  }
  return normalizeCarryTreasury(bundledTreasury, Date.now()) ? bundledTreasury : null;
}

export function getCryptoCarry() {
  if (pending) return pending;
  pending = Promise.all([
    fetchCached('btc_carry_deribit_quote_v1', getDatedQuote, CRYPTO_CARRY_REFRESH_MS, null, null, false, 0),
    fetchCached('btc_carry_treasury_3m_v1', getTreasury, HOUR_MS, null, null, false, 48 * HOUR_MS),
  ]).then(([quote, treasury]) => buildCryptoCarry(quote, treasury, Date.now())).finally(() => { pending = null; });
  return pending;
}
