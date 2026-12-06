import { finiteNumber } from './leverageStressEngine.js';

export const OVERHANG_FLOAT_PCT = 30;
export const OVERHANG_FDV_MULTIPLE = 3;

export function measureSupplyOverhang(market) {
  const circulating = finiteNumber(market?.circulating_supply);
  const maximum = finiteNumber(market?.max_supply);
  const fdv = finiteNumber(market?.fully_diluted_valuation);
  const marketCap = finiteNumber(market?.market_cap);
  const floatPct = circulating > 0 && maximum >= circulating ? 100 * circulating / maximum : null;
  const fdvToMc = fdv > 0 && marketCap > 0 ? fdv / marketCap : null;
  const high = (floatPct !== null && floatPct <= OVERHANG_FLOAT_PCT) ||
    (fdvToMc !== null && fdvToMc >= OVERHANG_FDV_MULTIPLE);
  return { floatPct, fdvToMc, high };
}

export function normalizeTreasuryMarket(company, market, fetchedAt) {
  if (market?.id !== company.id || market.symbol !== `${company.ticker}.US` || market.type !== 'company') return null;
  const treasuryUsd = finiteNumber(market.total_treasury_value_usd);
  const ratio = finiteNumber(market.m_nav);
  const primary = Array.isArray(market.holdings) ? market.holdings.find((holding) => holding?.coin_id === company.coinId) : null;
  const units = finiteNumber(primary?.amount);
  const unitsPerShare = finiteNumber(primary?.amount_per_share);
  if (!(treasuryUsd > 0) || ratio === null || !(units > 0)) return null;
  return { ratio, treasuryUsd, units, unitsPerShare: unitsPerShare > 0 ? unitsPerShare : null, fetchedAt };
}
