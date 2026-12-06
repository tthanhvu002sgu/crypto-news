import test from 'node:test';
import assert from 'node:assert/strict';
import { createVpin } from './vpinEngine.js';
import { summarizeBaseline } from './leverageStressEngine.js';
import { buildAdlStress } from './adlStressEngine.js';
import { measureSupplyOverhang, normalizeTreasuryMarket } from './valuationRiskEngine.js';

const minute = 60_000;
const day = 1440 * minute;
const trade = (id, qty, isTakerSell) => ({ id, qty, isTakerSell, timestamp: id * 1000 });

test('VPIN splits a trade across volume buckets; incomplete buckets do not enter the rolling window', () => {
  const vpin = createVpin({ bucketBtc: 10, windowSize: 2 });
  vpin.addTrade(trade(1, 5, false));
  vpin.addTrade(trade(2, 20, true));
  assert.equal(vpin.read().value, 0.5);
  vpin.addTrade(trade(2, 20, true));
  vpin.addTrade(trade(3, 5, false));
  assert.equal(vpin.read().value, 0.5);
  vpin.addTrade(trade(4, 10, true));
  assert.equal(vpin.read().value, 0.5);
  vpin.addTrade(trade(6, 10, true));
  assert.equal(vpin.read().value, null);
  assert.equal(vpin.read().completedBuckets, 1);
});

test('90D OI uses closed UTC observations and compares live OI for the same eligible cohort', () => {
  const now = 100 * day + minute;
  const snapshots = [{ code: 'Bybit', oiBtc: 75 }, { code: 'OKX', oiBtc: 500 }];
  const rows = Array.from({ length: 90 }, (_, i) => ({ timestamp: (10 + i) * day, value: 100 }));
  const histories = { Bybit: [...rows, { timestamp: 100 * day, value: 1000 }], OKX: rows.slice(-40) };
  assert.deepEqual(summarizeBaseline(snapshots, histories, now, { days: 90, minimumVenues: 1, closedOnly: true }), {
    venues: ['Bybit'], sampleDays: 90, percentile: 0, drawdownPct: 25, currentOiBtc: 75, peakOiBtc: 100,
  });
  assert.equal(summarizeBaseline(snapshots, { Bybit: rows.slice(-80) }, now, { days: 90, minimumVenues: 1, closedOnly: true }), null);
});

test('ADL stress matches basis and BTC OI on the same venues and requires a comparable 24h window', () => {
  const end = 100 * day;
  const now = end + 3 * minute;
  const snapshot = (basis, oi) => ({ indexPrice: 100, lastPrice: 100 + basis, timestamp: now, oi });
  const history = { Binance: [{ timestamp: end - day, value: 100 }, { timestamp: end, value: 94 }],
    Bybit: [{ timestamp: end - day, value: 100 }, { timestamp: end, value: 100 }] };
  const quotes = { Binance: snapshot(0, 94), Bybit: snapshot(-1, 100) };
  assert.equal(buildAdlStress(quotes, history, now).status, 'NO_SIGNAL');
  quotes.Binance = snapshot(-1, 94);
  assert.equal(buildAdlStress(quotes, history, now).status, 'ADL_STRESS');
  history.Binance[0].timestamp += minute;
  assert.equal(buildAdlStress(quotes, history, now).status, 'PARTIAL');
});

test('supply overhang keeps unbounded float separate from a reported FDV and flags thresholds', () => {
  const token = { circulating_supply: 20, max_supply: 100, fully_diluted_valuation: 500, market_cap: 100 };
  assert.deepEqual(measureSupplyOverhang(token), { floatPct: 20, fdvToMc: 5, high: true });
  assert.deepEqual(measureSupplyOverhang({ ...token, max_supply: null, market_cap: 0 }), {
    floatPct: null, fdvToMc: null, high: false,
  });
  assert.equal(measureSupplyOverhang({ ...token, max_supply: 10 }).floatPct, null);
});

test('DAT preserves vendor mNAV and validates company identity and primary holdings', () => {
  const company = { id: 'bitmine', ticker: 'BMNR', coinId: 'ethereum' };
  const market = {
    id: 'bitmine', type: 'company', symbol: 'BMNR.US', m_nav: 0.86, total_treasury_value_usd: 5000,
    holdings: [{ coin_id: 'bitcoin', amount: 10 }, { coin_id: 'ethereum', amount: 150, amount_per_share: 0.012 }],
  };
  assert.deepEqual(normalizeTreasuryMarket(company, market, day), {
    ratio: 0.86, treasuryUsd: 5000, units: 150, unitsPerShare: 0.012, fetchedAt: day,
  });
  assert.equal(normalizeTreasuryMarket(company, { ...market, symbol: 'MSTR.US' }, day), null);
  assert.equal(normalizeTreasuryMarket(company, { ...market, m_nav: null }, day), null);
  assert.equal(normalizeTreasuryMarket(company, { ...market, holdings: [market.holdings[0]] }, day), null);
});
