import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { buildMarketFragility, FRAGILITY_WINDOW_MS, measureDepthBand } from './marketFragilityEngine.js';
import { getMarketFragilityInputs, getMarketFragilityLiquidations } from './leverageStressService.js';

const SLOT = FRAGILITY_WINDOW_MS;
const END = Date.UTC(2026, 11, 6, 12);
const NOW = END + 3 * 60_000;
const EDGES = [3, 2, 1, 0].map((offset) => END - offset * SLOT);
const VENUES = ['Binance', 'Bybit'];
const points = (values) => EDGES.map((timestamp, index) => ({ timestamp, value: values[index] }));
const hourlyBook = {
  bids: [[99, 2], [98, 3], [97, 7]],
  asks: [[101, 4], [102, 5], [103, 9]],
};

test('depth cannot claim complete coverage when a returned price level has unreadable size', () => {
  assert.equal(measureDepthBand({ ...hourlyBook, bids: [[99, 2], [98.5, 'missing'], [97, 7]] }), null);
});

test('an exact OI sample wins over a later off-boundary observation', () => {
  const exact = points([100, 100, 100, 100]);
  const oiHistory = { Binance: [...exact, { timestamp: END + 2000, value: 80 }], Bybit: exact };
  assert.equal(buildMarketFragility({ oiHistory, now: NOW }).oiChange.oiDeltaPct, 0);
});

function liquidations(values, venues = VENUES) {
  return {
    ok: true,
    history: EDGES.slice(0, 3).map((timestamp, index) => ({
      timestamp,
      byExchange: Object.fromEntries(venues.map((code) => [code, { totalUsd: values[index] }])),
    })),
  };
}

function liveSnapshot(venues = VENUES, percentile = 80) {
  return {
    timestamp: NOW,
    venues: venues.map((code) => ({ code, oiUsd: 200_000, timing: { oi: { sourceAt: NOW } } })),
    baseline: { percentile },
  };
}

test('depth values include exact ±2% prices, scale contracts, and flag shallow or crossed snapshots', () => {
  assert.deepEqual(measureDepthBand({ ...hourlyBook, btcPerUnit: 0.01 }), {
    bidUsd: 4.92, askUsd: 9.14, complete: true,
  });
  assert.equal(measureDepthBand({ ...hourlyBook, asks: [[101, 4]] }).complete, false);
  assert.equal(measureDepthBand({ ...hourlyBook, asks: [[99, 2]] }), null);
  assert.equal(measureDepthBand({ bids: [[97, 1]], asks: [[103, 1]] }).bidUsd, 0);
});

test('depth pressure uses the same fresh venues on both sides and excludes truncated books', () => {
  const books = {
    Binance: { bidUsd: 1500, askUsd: 4000, complete: true, timestamp: NOW },
    Bybit: { bidUsd: 100, askUsd: 100, complete: false, timestamp: NOW },
    OKX: { bidUsd: 25, askUsd: 25, complete: true, timestamp: NOW - 30 * 60_000 },
    Bitget: { bidUsd: 25, askUsd: 25, complete: true, timestamp: NOW },
  };
  const snapshot = liveSnapshot(['Binance', 'Bybit', 'OKX']);
  const result = buildMarketFragility({ snapshot, books, now: NOW });
  assert.equal(result.phase, 'FRAGILE');
  assert.deepEqual(result.depth.venues, ['Binance']);
  assert.deepEqual(result.depth.truncated, ['Bybit']);
  assert.deepEqual(result.depth.truncatedDepth, { bidUsd: 100, askUsd: 100 });
  assert.equal(result.depth.oiToBid, 200_000 / 1500);
  assert.equal(result.depth.oiToAsk, 50);
  assert.equal(result.depth.oiCoverage, 1 / 3);
  assert.equal(buildMarketFragility({ snapshot: { ...snapshot, isStale: true }, books, now: NOW }).phase, 'INSUFFICIENT_DATA');
  assert.equal(buildMarketFragility({ snapshot: liveSnapshot(VENUES, 70), books, now: NOW }).phase, 'INSUFFICIENT_DATA');
});

test('partial order books expose a lower bound without supplying an OI-to-depth ratio or fragility phase', () => {
  const snapshot = liveSnapshot(['Binance', 'Bybit', 'OKX']);
  const books = {
    Binance: { bidUsd: 80, askUsd: 100, complete: false, timestamp: NOW },
    Bybit: { bidUsd: 120, askUsd: 150, complete: false, timestamp: NOW },
    OKX: { bidUsd: 1000, askUsd: 1000, complete: false, timestamp: NOW - 4 * 60_000 },
  };
  const result = buildMarketFragility({ snapshot, books, now: NOW });
  assert.deepEqual(result.depth.truncated, ['Binance', 'Bybit']);
  assert.deepEqual(result.depth.truncatedDepth, { bidUsd: 200, askUsd: 250 });
  assert.equal(result.depth.bidUsd, null);
  assert.equal(result.depth.oiToBid, null);
  assert.equal(result.depth.pressure, null);
  assert.equal(result.phase, 'INSUFFICIENT_DATA');
});

test('cascade requires an OI drop and a rising or sustained liquidation pace on the same venues', () => {
  const oiHistory = { Binance: points([100, 100, 100, 99]), Bybit: points([100, 100, 100, 99]), OKX: points([900, 900, 900, 100]) };
  const result = buildMarketFragility({ oiHistory, liquidation: liquidations([20_000, 60_000, 600_000]), now: NOW });
  assert.equal(result.phase, 'CASCADING');
  assert.deepEqual(result.flow.venues, VENUES);
  assert.equal(result.flow.oiDeltaPct, -1);
  assert.equal(result.flow.liquidationUsd, 1_200_000);
  assert.equal(result.flow.priorMeanLiquidationUsd, 80_000);

  const sustainedOi = { Binance: points([100, 100, 98, 97]), Bybit: points([100, 100, 98, 97]) };
  const sustained = buildMarketFragility({ oiHistory: sustainedOi, liquidation: liquidations([800_000, 1_000_000, 600_000]), now: NOW });
  assert.equal(sustained.phase, 'CASCADING');
  const flat = { Binance: points([100, 100, 100, 100]), Bybit: points([100, 100, 100, 100]) };
  assert.notEqual(buildMarketFragility({ oiHistory: flat, liquidation: liquidations([20_000, 60_000, 600_000]), now: NOW }).phase, 'CASCADING');
  assert.notEqual(buildMarketFragility({ oiHistory, liquidation: liquidations([0, 0, 300_000]), now: NOW }).phase, 'CASCADING');
});

test('deleveraging requires a prior drop and liquidation spike followed by cooling and stable OI', () => {
  const liquidation = liquidations([250_000, 1_000_000, 150_000]);
  const oiHistory = { Binance: points([100, 99, 98, 98]), Bybit: points([100, 99, 98, 98]) };
  const snapshot = liveSnapshot();
  const books = { Binance: { bidUsd: 1500, askUsd: 2000, complete: true, timestamp: NOW } };
  assert.equal(buildMarketFragility({ snapshot, books, oiHistory, liquidation, now: NOW }).phase, 'DELEVERAGED');
  const stillFalling = { ...oiHistory, Binance: points([100, 99, 98, 97]) };
  assert.equal(buildMarketFragility({ oiHistory: stillFalling, liquidation, now: NOW }).phase, 'INSUFFICIENT_DATA');
});

test('only reported closed windows count, and reporting gaps do not become zero liquidation', () => {
  const oiHistory = { Binance: points([100, 99, 98, 98]), Bybit: points([100, 99, 98, 98]) };
  const liquidation = liquidations([200_000, 1_000_000, 0]);
  liquidation.history.push({
    timestamp: END,
    byExchange: { Binance: { totalUsd: 4_000_000 }, Bybit: { totalUsd: 4_000_000 } },
  });
  const closed = buildMarketFragility({ oiHistory, liquidation, now: NOW });
  assert.equal(closed.phase, 'DELEVERAGED');
  assert.equal(closed.flow.liquidationUsd, 0);
  const incomplete = { ...liquidation, history: liquidation.history.map((row, index) =>
    index === 2 ? { ...row, byExchange: { Binance: { totalUsd: 0 } } } : row) };
  assert.equal(buildMarketFragility({ oiHistory, liquidation: incomplete, now: NOW }).flow, null);
  assert.equal(buildMarketFragility({ oiHistory, liquidation: { ...liquidation, isStale: true }, now: NOW }).flow, null);
  assert.equal(buildMarketFragility({ oiHistory, liquidation, now: END + 1 }).flow, null);
});

test('15-minute OI remains available without liquidation data and uses only matching public samples', () => {
  const oiHistory = {
    Binance: points([100, 100, 100, 99]),
    Bybit: points([100, 100, 100, 97]).slice(-2),
    OKX: points([100, 100, 100, 1]).slice(0, -1),
  };
  for (const liquidation of [undefined, { ok: false, reason: 'MISSING_API_KEY' }, { ok: false, reason: 'PROXY_UNAVAILABLE' }, { ok: true, isStale: true }]) {
    const result = buildMarketFragility({ oiHistory, liquidation, now: NOW });
    assert.deepEqual(result.oiChange.venues, VENUES);
    assert.equal(result.oiChange.end, END);
    assert.equal(result.oiChange.oiDeltaPct, -2);
    assert.equal(result.oiChange.priorThirtyMinOiDeltaPct, null);
    assert.equal(result.flow, null);
  }
});

test('service pairs normalized public OI with explicit Coinalyze buckets and keeps depth coverage', async (t) => {
  t.mock.method(Date, 'now', () => NOW);
  const original = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = original; });
  const coinalyzeMarkets = VENUES.map((name) => ({
    symbol: `BTCUSDT_PERP.${name}`, exchange: name, base_asset: 'BTC', quote_asset: 'USDT', is_perpetual: true,
  }));
  const values = [100, 100, 100, 99];
  const payload = {
    '/fapi/v1/depth': { ...hourlyBook, T: NOW },
    '/v5/market/orderbook': { result: { b: hourlyBook.bids, a: [[101, 4]], ts: NOW } },
    '/api/v5/market/books-full': { data: [{ ...hourlyBook, ts: NOW }] },
    '/api/v2/mix/market/merge-depth': { data: { ...hourlyBook, ts: NOW } },
    '/futures/data/openInterestHist': EDGES.map((timestamp, index) => ({ timestamp, sumOpenInterest: values[index] })),
    '/v5/market/open-interest': { result: { list: EDGES.map((timestamp, index) => ({ timestamp, openInterest: 2 * values[index] })) } },
    '/api/v5/rubik/stat/contracts/open-interest-history': { data: [] },
    '/api/v3/market/open-interest-history': { data: { list: [] } },
    '/v1/exchanges': VENUES.map((name) => ({ code: name, name })),
    '/v1/future-markets': coinalyzeMarkets,
    '/v1/liquidation-history': coinalyzeMarkets.map(({ symbol }) => {
      const history = EDGES.slice(0, 3)
        .map((timestamp, index) => ({ t: timestamp / 1000, l: index === 2 ? 600_000 : 50_000, s: 0 }));
      return { symbol, history: [{ t: EDGES[2] / 1000, l: null, s: 10 }, ...history, history.at(-1)] };
    }),
  };
  let liquidationCalls = 0;
  axios.defaults.adapter = async (config) => {
    const path = new URL(config.url).pathname;
    assert.ok(Object.hasOwn(payload, path), path);
    if (path === '/v1/liquidation-history') {
      liquidationCalls += 1;
      assert.equal(config.params.interval, '15min');
      assert.equal(config.params.convert_to_usd, 'true');
      assert.equal(config.params.symbols.split(',').length, 2);
    }
    return { data: payload[path], status: 200, statusText: 'OK', headers: {}, config };
  };
  const inputs = await getMarketFragilityInputs();
  assert.equal(liquidationCalls, 0);
  assert.equal(inputs.books.OKX.bidUsd, 4.92);
  assert.equal(inputs.books.Bybit.complete, false);
  assert.deepEqual(inputs.oiHistory.Bybit, points(values));
  const liquidation = await getMarketFragilityLiquidations('fixture-key');
  const result = buildMarketFragility({ ...inputs, liquidation, snapshot: liveSnapshot() });
  assert.equal(result.phase, 'CASCADING');
  assert.deepEqual(result.flow.venues, VENUES);
  assert.equal(result.flow.liquidationUsd, 1_200_000);
  assert.equal((await getMarketFragilityLiquidations('')).reason, 'MISSING_API_KEY');
});
