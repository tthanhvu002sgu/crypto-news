import { LONG_SHORT_RANGES } from './binancePositioning.js';
import { normalizeMetricHistory } from './leverageStressEngine.js';

const URL_PATH = 'https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio-contract';
const PAGE_SIZE = 100;

async function readPage(params) {
  try {
    const response = await fetch(`${URL_PATH}?${params}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return [];
    const payload = await response.json();
    if (payload?.code !== '0' || !Array.isArray(payload.data)) return [];
    return normalizeMetricHistory(payload.data.flatMap((row) => (
      Array.isArray(row) ? [{ timestamp: row[0], value: row[1] }] : []
    )));
  } catch {
    return [];
  }
}

export async function loadOkxPositioning(range) {
  const { period, limit } = LONG_SHORT_RANGES[range];
  const params = new URLSearchParams({
    instId: 'BTC-USDT-SWAP',
    period: period === '1d' ? '1Dutc' : '1H',
    limit: String(Math.min(PAGE_SIZE, limit)),
  });
  const latest = await readPage(params);
  if (limit <= PAGE_SIZE || latest.length < PAGE_SIZE) return latest;

  params.set('limit', String(limit - latest.length));
  params.set('end', String(latest[0].timestamp));
  const older = await readPage(params);
  return normalizeMetricHistory([...older, ...latest]);
}
