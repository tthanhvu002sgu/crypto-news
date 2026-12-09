import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { getBinancePositioningHistory, getLeverageStress, getOkxLongShortHistory } from './leverageStressService.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const TODAY = Date.UTC(2026, 11, 6);
const NOW = TODAY + 7 * HOUR;
const DAYS = Array.from({ length: 30 }, (_, index) => TODAY - (29 - index) * DAY);

test('OKX on GitHub Pages reads actual points from the published snapshot', async (t) => {
  const originalWindow = globalThis.window;
  globalThis.window = { location: { hostname: 'example.github.io' } };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  t.mock.method(Date, 'now', () => NOW);
  const points = [{ timestamp: TODAY - DAY, value: 1.6 }];
  mockResponses(t, {
    '/tthanhvu002sgu/crypto-news/codex/okx-positioning-data/okx-positioning.json': () => ({
      hourly: [{ timestamp: TODAY, value: 1.8 }],
      daily: [...points, { timestamp: TODAY - 90 * DAY, value: 1.2 }],
    }),
  });
  const result = await getOkxLongShortHistory('90D', true);
  assert.deepEqual(result?.points, points);
});

function mockResponses(t, responses) {
  const original = axios.defaults.adapter;
  axios.defaults.adapter = async (config) => {
    const url = new URL(config.url);
    const response = responses[url.pathname];
    assert.ok(response, `Unexpected route ${url.pathname}`);
    const data = response(config.params ?? {});
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  t.after(() => { axios.defaults.adapter = original; });
}

const okx = (entry) => ({ code: '0', data: [entry] });
const bybit = (list) => ({ retCode: 0, time: Date.now(), result: { list } });
const bitget = (entry) => ({ code: '00000', requestTime: Date.now(), data: [entry] });

function marketResponses({ binanceOi, binanceFunding, okxFunding, okxSpot } = {}) {
  return {
    '/fapi/v1/openInterest': () => ({ openInterest: 110, time: Date.now(), ...binanceOi }),
    '/fapi/v1/premiumIndex': () => ({ markPrice: 1000, lastFundingRate: 0, time: Date.now(), ...binanceFunding }),
    '/fapi/v1/fundingInfo': () => [],
    '/api/v3/ticker/24hr': () => ({ quoteVolume: 130_000, closeTime: Date.now() }),
    '/futures/data/openInterestHist': () => DAYS.map((timestamp) => ({ timestamp, sumOpenInterest: 100 })),
    '/v5/market/tickers': ({ category }) => bybit([category === 'linear'
      ? { singleOpenInterest: 110, singleOpenInterestValue: 110_000, fundingRate: 0, fundingIntervalHour: 8 }
      : { turnover24h: 100_000 }]),
    '/v5/market/open-interest': () => bybit(DAYS.map((timestamp) => ({ timestamp, singleOpenInterest: 100 }))),
    '/api/v5/public/open-interest': () => okx({ ts: Date.now(), oiCcy: 110, oiUsd: 110_000 }),
    '/api/v5/public/funding-rate': () => okx({
      ts: Date.now(), fundingRate: 0.0001, fundingTime: NOW + 4 * HOUR, nextFundingTime: NOW + 12 * HOUR,
      ...okxFunding,
    }),
    '/api/v5/market/ticker': () => okx({ ts: Date.now(), volCcy24h: 100_000, ...okxSpot }),
    '/api/v5/rubik/stat/contracts/open-interest-history': () => ({ code: '0', data: DAYS.map((timestamp) => [timestamp, null, 100]) }),
    '/api/v3/market/tickers': ({ category }) => bitget(category === 'USDT-FUTURES'
      ? { ts: Date.now(), openInterest: 220, markPrice: 1000 } : { ts: Date.now(), turnover24h: 100_000 }),
    '/api/v3/market/current-fund-rate': () => bitget({ fundingRate: 0, fundingRateInterval: 8 }),
    '/api/v3/market/open-interest-history': () => ({
      code: '00000', data: { list: DAYS.map((timestamp) => ({ timestamp, oneSideOpenInterest: 100 })) },
    }),
    '/info': () => [{ universe: [{ name: 'BTC' }] }, [{ openInterest: 100, markPx: 1000, funding: 0 }]],
  };
}

test('LOGIC-001 rejects an old OI snapshot and independently excludes stale funding and spot', async (t) => {
  t.mock.method(Date, 'now', () => NOW);
  const binanceOi = { openInterest: 1000, time: NOW - 8 * HOUR };
  const binanceFunding = { lastFundingRate: 0.0006, time: NOW };
  const okxFunding = { ts: NOW };
  const okxSpot = { ts: NOW };
  mockResponses(t, marketResponses({ binanceOi, binanceFunding, okxFunding, okxSpot }));

  let snapshot = await getLeverageStress(true);
  assert.equal(snapshot.totalOiBtc, 430);
  assert.ok(!snapshot.venues.some((venue) => venue.code === 'Binance'));
  assert.notEqual(snapshot.risk, 'CASCADE_RISK');

  [binanceOi.time, binanceOi.openInterest] = [NOW, 110];
  binanceFunding.time = NOW - 8 * HOUR;
  snapshot = await getLeverageStress(true);
  assert.ok(!snapshot.venues.some((venue) => venue.code === 'Binance'), 'stale mark cannot supply OI in USD');

  binanceFunding.time = NOW;
  okxFunding.ts = NOW - 8 * HOUR;
  okxSpot.ts = NOW - 8 * HOUR;
  snapshot = await getLeverageStress(true);
  assert.equal(snapshot.venues.find((venue) => venue.code === 'OKX')?.fundingPct8h, null);
  assert.ok(!snapshot.spotVenues.includes('OKX'));
  assert.equal(snapshot.totalOiBtc, 540);
  assert.equal(snapshot.fundingCount, 4);

  okxFunding.ts = NOW;
  okxSpot.ts = NOW;
  snapshot = await getLeverageStress(true);
  assert.equal(snapshot.totalOiBtc, 540);
  assert.equal(snapshot.fundingCount, 5);
  assert.equal(snapshot.spotVenues.length, 4);
  assert.equal(snapshot.venues.find((venue) => venue.code === 'Binance').timing.oi.sourceAt, NOW);
  assert.equal(snapshot.venues.find((venue) => venue.code === 'Hyperliquid').timing.oi.sourceAt, null);
  assert.equal(snapshot.venues.find((venue) => venue.code === 'Hyperliquid').timing.oi.receivedAt, NOW);
});

test('LOGIC-002 keeps in-window chart data on timeout until the fallback expires, then recovers', async (t) => {
  let now = NOW;
  let fail = false;
  let value = 101;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(console, 'error', () => {});
  mockResponses(t, {
    '/futures/data/openInterestHist': () => {
      if (fail) throw new Error('simulated timeout');
      return [{ timestamp: NOW - 23.9 * HOUR, sumOpenInterest: 97 }, { timestamp: NOW, sumOpenInterest: value }];
    },
    '/futures/data/globalLongShortAccountRatio': () => [{ timestamp: NOW, longShortRatio: 1.2 }],
  });

  const initial = await getBinancePositioningHistory('oi', '24H', true);
  assert.equal(initial.points.at(-1).value, 101);
  now += 10 * MINUTE;
  fail = true;
  const [retained, accounts] = await Promise.all([
    getBinancePositioningHistory('oi', '24H', true),
    getBinancePositioningHistory('accounts', '24H', true),
  ]);
  assert.deepEqual(retained?.points, [{ timestamp: NOW, value: 101 }]);
  assert.equal(retained.isStale, true);
  assert.equal(accounts.points.at(-1).value, 1.2);
  assert.ok(!accounts.isStale);

  now = NOW + 15 * MINUTE + 1;
  assert.equal(await getBinancePositioningHistory('oi', '24H', true), null);
  fail = false;
  value = 105;
  const restored = await getBinancePositioningHistory('oi', '24H', true);
  assert.equal(restored.points.at(-1).value, 105);
  assert.ok(!restored.isStale);
});

test('LOGIC-003 derives OKX funding interval from the upcoming schedule and retains valid OI', async (t) => {
  t.mock.method(Date, 'now', () => NOW);
  const okxFunding = { prevFundingTime: NOW };
  mockResponses(t, marketResponses({ okxFunding }));
  const fetchOkx = async () => (await getLeverageStress(true)).venues.find((venue) => venue.code === 'OKX');

  assert.equal((await fetchOkx()).fundingPct8h, 0.01);
  delete okxFunding.prevFundingTime;
  assert.equal((await fetchOkx()).fundingPct8h, 0.01);
  okxFunding.nextFundingTime = NOW + 8 * HOUR;
  assert.equal((await fetchOkx()).fundingPct8h, 0.02);
  okxFunding.nextFundingTime = NOW + 3 * HOUR;
  const invalid = await fetchOkx();
  assert.equal(invalid.fundingPct8h, null);
  assert.equal(invalid.oiBtc, 110);
});
