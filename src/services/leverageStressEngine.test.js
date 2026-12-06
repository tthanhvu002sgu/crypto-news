import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeverageStress, normalizeMetricHistory, normalizeVenueSnapshot,
} from './leverageStressEngine.js';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 6, 7);
const today = Math.floor(now / DAY) * DAY;

function venue(code, oiBtc, overrides = {}) {
  return normalizeVenueSnapshot({
    code, oiBtc, oiUsd: oiBtc * 1000, spotVolumeUsd: 100_000,
    fundingRate: 0.0004, fundingHours: 8, ...overrides,
  });
}

function history(valueAt) {
  return Array.from({ length: 30 }, (_, i) => ({
    timestamp: today - (29 - i) * DAY, value: valueAt(i),
  }));
}

test('normalizes funding by its settlement interval and keeps missing rates unknown', () => {
  assert.equal(venue('Hyperliquid', 100, { fundingRate: '0.00005', fundingHours: 1 }).fundingPct8h, 0.04);
  assert.equal(venue('Bybit', 100, { fundingRate: '0', fundingHours: 4 }).fundingPct8h, 0);
  assert.equal(venue('OKX', 100, { fundingRate: '', fundingHours: 8 }).fundingPct8h, null);
  assert.equal(venue('Bitget', 100, { fundingHours: null }).fundingPct8h, null);
  assert.equal(venue('Binance', 100, { oiUsd: '', markPrice: 2000 }).oiUsd, 200_000);
});

test('compares the same venues throughout the baseline and pairs OI with spot by venue', () => {
  const live = [
    venue('Binance', 300, { fundingRate: 0.0006 }),
    venue('Bybit', 300),
    venue('OKX', 300),
    venue('Hyperliquid', 1_000, { spotVolumeUsd: null, fundingRate: -0.0001 }),
  ];
  const baseline = {
    Binance: history((i) => 100 + i),
    Bybit: history(() => 100),
    OKX: history(() => 200),
    Bitget: history(() => 10_000),
  };
  const result = buildLeverageStress(live, baseline, now);
  assert.equal(result.totalOiBtc, 1_900);
  assert.equal(result.totalOiUsd, 1_900_000);
  assert.deepEqual(result.baseline.venues, ['Binance', 'Bybit', 'OKX']);
  assert.equal(result.baseline.percentile, 100);
  assert.equal(result.baseline.drawdownPct, 0);
  assert.equal(result.oiToSpot, 3);
  assert.ok(Math.abs(result.weightedFundingPct8h - 0.0168421052631579) < 1e-10);
  assert.equal(result.risk, 'HEATED');
  assert.equal(buildLeverageStress(live.slice(0, 3), baseline, now).risk, 'CASCADE_RISK');
});

test('requires shared recent daily observations and enough live funding and spot coverage', () => {
  const live = [venue('Binance', 50), venue('Bybit', 50), venue('OKX', 50)];
  const complete = history(() => 100);
  const baseline = { Binance: complete, Bybit: complete, OKX: complete };
  const result = buildLeverageStress(live, baseline, now);
  assert.equal(result.baseline.drawdownPct, 50);
  assert.equal(result.baseline.percentile, 0);
  assert.equal(buildLeverageStress(live, { ...baseline, OKX: complete.slice(0, 25) }, now).risk, 'INSUFFICIENT_DATA');
  assert.equal(buildLeverageStress([live[0], live[1], venue('OKX', 500, { fundingRate: null })], baseline, now).risk, 'INSUFFICIENT_DATA');
  assert.equal(buildLeverageStress([live[0], live[1], venue('OKX', 50, { spotVolumeUsd: null })], baseline, now).risk, 'INSUFFICIENT_DATA');
});

test('distinguishes calm markets from extreme short crowding at high OI', () => {
  const baseline = { Binance: history(() => 100), Bybit: history(() => 100), OKX: history(() => 100) };
  const codes = Object.keys(baseline);
  const calm = codes.map((code) => venue(code, 100, { fundingRate: 0.0001 }));
  assert.equal(buildLeverageStress(calm, baseline, now).risk, 'CALM');
  assert.equal(buildLeverageStress(calm, baseline, now).baseline.percentile, 50);
  const stressed = codes.map((code) => venue(code, 250, { fundingRate: -0.0003 }));
  assert.equal(buildLeverageStress(stressed, baseline, now).risk, 'CASCADE_RISK');
});

test('drops invalid observations and preserves chronological order and genuine zeros', () => {
  assert.deepEqual(normalizeMetricHistory([
    { timestamp: today, value: '0' },
    { timestamp: today - DAY, value: '' },
    { timestamp: today - 2 * DAY, value: '2' },
    { timestamp: today, value: null },
    { timestamp: '', value: 5 },
  ]), [{ timestamp: today - 2 * DAY, value: 2 }, { timestamp: today, value: 0 }]);
});

test('LOGIC-004 keeps the largest valid cohort when another venue reduces shared days', () => {
  const complete = history(() => 100);
  const live = [
    venue('Binance', 50), venue('Bybit', 50), venue('OKX', 50), venue('Bitget', 10_000),
  ];
  const partial = {
    Binance: complete,
    Bybit: complete,
    OKX: complete.slice(3),
    Bitget: complete.filter((_, index) => index < 3 || index >= 6),
  };
  const three = buildLeverageStress(live, partial, now).baseline;
  assert.deepEqual(three, { venues: ['Binance', 'Bybit', 'OKX'], sampleDays: 27, percentile: 0, drawdownPct: 50 });
  assert.deepEqual(buildLeverageStress([...live].reverse(), partial, now).baseline, three);

  const four = buildLeverageStress(live, { ...partial, Bitget: complete }, now).baseline;
  assert.deepEqual(four.venues, ['Binance', 'Bybit', 'OKX', 'Bitget']);
  assert.equal(four.sampleDays, 27);
  const none = buildLeverageStress(live, { ...partial, Bybit: complete.slice(0, 26), OKX: complete.slice(4) }, now);
  assert.equal(none.baseline, null);
  assert.equal(none.risk, 'INSUFFICIENT_DATA');
});

test('LOGIC-006 honors both sides of the funding thresholds despite weighted arithmetic error', () => {
  const baseline = { Binance: history(() => 100), Bybit: history(() => 100), OKX: history(() => 100) };
  const cases = [
    { threshold: 0.00025, weight: 100_000_001, stressed: false },
    { threshold: -0.00015, weight: 100_000_006, stressed: false },
    { threshold: 0.0004, weight: 100_000_024, stressed: true },
    { threshold: -0.00025, weight: 100_000_001, stressed: true },
  ];
  for (const { threshold, weight, stressed } of cases) {
    const direction = Math.sign(threshold);
    const atOrAbove = stressed ? 'CASCADE_RISK' : 'HEATED';
    const below = stressed ? 'HEATED' : 'CALM';
    const riskAt = (fundingRate) => buildLeverageStress(Object.keys(baseline).map((code) => venue(
      code,
      stressed ? 300 : 100,
      { oiUsd: weight, spotVolumeUsd: stressed ? 40_000_000 : weight, fundingRate },
    )), baseline, now).risk;
    assert.equal(riskAt(threshold - direction * 1e-10), below, `below ${threshold}`);
    assert.equal(riskAt(threshold), atOrAbove, `at ${threshold}`);
    assert.equal(riskAt(threshold + direction * 1e-10), atOrAbove, `above ${threshold}`);
  }
});
