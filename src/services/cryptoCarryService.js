import axios from 'axios';
import { getFredCsvObservation } from './api.js';
import { buildCryptoCarry, normalizeCarryQuote, rankCarryFutures } from './cryptoCarryEngine.js';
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

async function getTreasury() {
  if (typeof window === 'undefined') return getFredCsvObservation('DGS3MO');
  if (window.location.hostname.endsWith('.github.io')) return null;
  const { data } = await axios.get('/api/treasury-3m', { timeout: 8000 });
  return typeof data?.date === 'string' && Number.isFinite(data.value) ? data : null;
}

export function getCryptoCarry() {
  if (pending) return pending;
  pending = Promise.all([
    fetchCached('btc_carry_deribit_quote_v1', getDatedQuote, CRYPTO_CARRY_REFRESH_MS, null, null, false, 0),
    fetchCached('btc_carry_treasury_3m_v1', getTreasury, HOUR_MS, null, null, false, 48 * HOUR_MS),
  ]).then(([quote, treasury]) => buildCryptoCarry(quote, treasury, Date.now())).finally(() => { pending = null; });
  return pending;
}
