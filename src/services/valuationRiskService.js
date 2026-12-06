import axios from 'axios';
import { fetchCached } from '../utils/cache.js';
import { measureSupplyOverhang, normalizeTreasuryMarket } from './valuationRiskEngine.js';

const MINUTE = 60_000;
export const VALUATION_REFRESH_MS = 15 * MINUTE;

export const TREASURY_COMPANIES = [
  { ticker: 'MSTR', id: 'strategy', asset: 'BTC', coinId: 'bitcoin' },
  { ticker: 'BMNR', id: 'bitmine', asset: 'ETH', coinId: 'ethereum' },
];

export async function getTreasuryRatios() {
  return Promise.all(TREASURY_COMPANIES.map(async (company) => {
    const valuation = await fetchCached(`dat_treasury_v1_${company.id}`, async () => {
      const { data } = await axios.get(`https://api.coingecko.com/api/v3/public_treasury/${company.id}`, { timeout: 5500 });
      return normalizeTreasuryMarket(company, data, Date.now());
    }, VALUATION_REFRESH_MS, null, null, false, 3 * VALUATION_REFRESH_MS);
    return { ...company, valuation };
  }));
}

export async function getSupplyOverhang(coinIds) {
  const markets = await fetchCached(`scanner_overhang_v1_${coinIds.join(',')}`, async () => {
    try {
      const { data } = await axios.get('https://api.coingecko.com/api/v3/coins/markets', {
        params: { vs_currency: 'usd', ids: coinIds.join(','), per_page: coinIds.length, sparkline: false },
        timeout: 6500,
      });
      if (!Array.isArray(data) || !data.length) return null;
      return Object.fromEntries(data.map((market) => [market.id, {
        ...measureSupplyOverhang(market), timestamp: Date.parse(market.last_updated),
      }]));
    } catch {
      return null;
    }
  }, VALUATION_REFRESH_MS, null, null, false, 0);
  if (!markets) return null;
  const now = Date.now();
  return Object.fromEntries(Object.entries(markets).filter(([, { timestamp }]) =>
    timestamp >= now - 24 * 60 * MINUTE && timestamp <= now + MINUTE,
  ));
}
