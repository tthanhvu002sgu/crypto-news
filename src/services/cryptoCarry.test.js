import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { buildCryptoCarry, normalizeCarryQuote, rankCarryFutures, summarizeCarryContext } from './cryptoCarryEngine.js';
import { getCryptoCarry, getTreasury } from './cryptoCarryService.js';
import treasury3m from '../../api/treasury-3m.js';
import staticFlowHistory from '../data/etfFlowHistoryStatic.json' with { type: 'json' };
import { parseEtfDateToUtc } from '../utils/etfFlows.js';

test('a cached copy of bundled ETF flows cannot corroborate an unwind after JSON serialization', () => {
  const bundled = [...staticFlowHistory];
  bundled.isFallback = true;
  const reloaded = JSON.parse(JSON.stringify(bundled));
  const now = parseEtfDateToUtc(bundled.at(-1).date).getTime() + 24 * 3600_000;
  assert.equal(summarizeCarryContext(null, reloaded, now).etf, null);
});

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 6, 12);

function instrument(instrument_name, days, overrides = {}) {
  return {
    instrument_name, expiration_timestamp: NOW + days * DAY,
    kind: 'future', price_index: 'btc_usd', is_active: true, ...overrides,
  };
}

function ticker(instrument_name, overrides = {}) {
  return {
    instrument_name, timestamp: NOW, index_price: 100, best_bid_price: 100.9, best_ask_price: 101.1, state: 'open',
    ...overrides,
  };
}

const [contract] = rankCarryFutures([instrument('BTC-6MAR27', 90)], NOW);
const fred = { date: '2026-12-04', value: 3.2 };

test('Pages reads the daily snapshot and API-backed hosts recover from stale or failed responses', async (t) => {
  t.mock.method(Date, 'now', () => NOW);
  const location = { hostname: 'example.github.io' };
  globalThis.window = { location };
  t.after(() => { delete globalThis.window; });
  const requests = [];
  let apiFails = false;
  t.mock.method(axios, 'get', async (url) => {
    requests.push(url);
    if (url === '/api/treasury-3m') {
      if (apiFails) throw new Error('HTTP 502');
      return { data: { ...fred, date: '2026-11-01' } };
    }
    assert.match(url, /^https:\/\/raw\.githubusercontent\.com\/.+\/HEAD\/src\/data\/treasury3m\.json$/);
    return { data: fred };
  });
  assert.deepEqual(await getTreasury(), fred);
  assert.equal(requests.length, 1);
  location.hostname = 'localhost';
  for (apiFails of [false, true]) {
    requests.length = 0;
    assert.deepEqual(await getTreasury(), fred);
    assert.equal(requests[0], '/api/treasury-3m');
    assert.equal(requests.length, 2);
  }
});

test('ranks only active BTC/USD dated futures by distance from 90 days', () => {
  const candidates = rankCarryFutures([
    instrument('BTC-PERPETUAL', 90),
    instrument('BTC-28MAR27', 112),
    instrument('BTC-7MAR27', 91),
    instrument('BTC-5MAR27', 89),
    instrument('BTC-6MAR27', 90, { is_active: false }),
    instrument('BTC-8MAR27', 92, { price_index: 'btc_usdc' }),
    instrument('BTC-6DEC26', 0),
    instrument('BTC-16JAN27', 41),
  ], NOW);
  assert.deepEqual(candidates.map(({ instrument: name }) => name), ['BTC-5MAR27', 'BTC-7MAR27', 'BTC-28MAR27']);
});

test('uses a fresh quoted midpoint and index and rejects crossed, wide, stale, or foreign quotes', () => {
  assert.equal(normalizeCarryQuote(contract, ticker(contract.instrument), NOW).future, 101);
  for (const invalid of [
    { best_ask_price: 100 }, { best_bid_price: 100, best_ask_price: 102 },
    { timestamp: NOW - 120_001 }, { timestamp: NOW + 30_001 }, { index_price: 0 },
    { instrument_name: 'BTC-PERPETUAL' }, { state: 'closed' },
  ]) assert.equal(normalizeCarryQuote(contract, ticker(contract.instrument, invalid), NOW), null);
});

test('annualizes the dated basis in percent and subtracts the Treasury rate in percentage points', () => {
  const quote = normalizeCarryQuote(contract, ticker(contract.instrument), NOW);
  const result = buildCryptoCarry(quote, fred, NOW);
  assert.ok(Math.abs(result.basis.basisPct - 365 / 90) < 1e-10);
  assert.ok(Math.abs(result.carrySpreadPp - (365 / 90 - 3.2)) < 1e-10);
  assert.equal(result.status, 'BASIS_UNWIND_RISK');
  const boundaryRate = result.basis.basisPct - 1;
  assert.equal(buildCryptoCarry(quote, { ...fred, value: boundaryRate }, NOW).status, 'BASIS_UNWIND_RISK');
  assert.equal(buildCryptoCarry(quote, { ...fred, value: boundaryRate - 0.001 }, NOW).status, 'CARRY_ABOVE_THRESHOLD');
  const backwardation = normalizeCarryQuote(contract, ticker(contract.instrument, {
    best_bid_price: 98.9, best_ask_price: 99.1,
  }), NOW);
  assert.ok(buildCryptoCarry(backwardation, fred, NOW).carrySpreadPp < 0);
});

test('missing or stale inputs suppress the unwind alert while leaving a valid independent leg visible', () => {
  const quote = normalizeCarryQuote(contract, ticker(contract.instrument), NOW);
  for (const observation of [null, { ...fred, date: '2026-11-25' }, { ...fred, date: '2026-12-07' }, { ...fred, value: '.' }]) {
    const result = buildCryptoCarry(quote, observation, NOW);
    assert.ok(result.basis);
    assert.equal(result.carrySpreadPp, null);
    assert.equal(result.status, 'INSUFFICIENT_DATA');
  }
  assert.ok(buildCryptoCarry(null, fred, NOW).treasury);
  assert.equal(buildCryptoCarry(quote, fred, NOW + 120_001).status, 'INSUFFICIENT_DATA');
});

test('keeps actual gross short change and the last five unique ETF sessions as dated context', () => {
  const cot = { history: [
    { rawDate: '2026-12-01', leveragedFunds: { net: -100, short: 210 } },
    { rawDate: '2026-11-24', leveragedFunds: { net: -130, short: 200 } },
  ] };
  const etf = [
    { date: '27/11/26', flow: 999 },
    { date: '30/11/26', flow: 10 },
    { date: '01/12/26', flow: -20 },
    { date: '02/12/26', flow: -30 },
    { date: '03/12/26', flow: 0 },
    { date: '04/12/26', flow: -5 },
    { date: '2026-12-04', flow: -10 },
    { date: '07/12/26', flow: 999 },
  ];
  const result = summarizeCarryContext(cot, etf, NOW);
  assert.deepEqual(result.positioning, { net: -100, shortChange: 10, date: '2026-12-01' });
  assert.deepEqual(result.etf, { netFlowM: -50, date: '2026-12-04' });
  assert.deepEqual(summarizeCarryContext({ ...cot, isFallback: true }, Object.assign([...etf], { isFallback: true }), NOW), {
    positioning: null, etf: null,
  });
  assert.deepEqual(summarizeCarryContext(cot, etf, NOW + 12 * DAY), { positioning: null, etf: null });
});

test('carry service skips a bad nearest ticker, reads the dated FRED CSV, and deduplicates refreshes', async (t) => {
  t.mock.method(Date, 'now', () => NOW);
  const original = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = original; });
  const calls = [];
  axios.defaults.adapter = async (config) => {
    const url = new URL(config.url);
    const method = url.pathname.split('/').at(-1);
    calls.push(method);
    let data;
    if (method === 'get_instruments') {
      assert.equal(config.params.kind, 'future');
      data = { result: [instrument('BTC-6MAR27', 90), instrument('BTC-7MAR27', 91)] };
    } else if (method === 'ticker') {
      const name = config.params.instrument_name;
      data = { result: ticker(name, name === 'BTC-6MAR27' ? { best_bid_price: 0 } : {}) };
    } else {
      assert.equal(method, 'fredgraph.csv');
      assert.equal(url.searchParams.get('id'), 'DGS3MO');
      data = 'observation_date,DGS3MO\n2026-12-03,3.25\n2026-12-04,3.20\n2026-12-05,.\n';
    }
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  const first = getCryptoCarry();
  assert.equal(getCryptoCarry(), first);
  const result = await first;
  assert.equal(result.basis.instrument, 'BTC-7MAR27');
  assert.deepEqual(result.treasury, { date: '2026-12-04', rate: 3.2 });
  assert.equal(result.status, 'BASIS_UNWIND_RISK');
  assert.equal(calls.length, 4);
  await getCryptoCarry();
  assert.equal(calls.length, 4);
});

test('shared Treasury route serves dated FRED observations and reports missing data', async (t) => {
  const original = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = original; });
  let payload = 'observation_date,DGS3MO\n2026-12-04,3.2\n2026-12-05,.\n';
  axios.defaults.adapter = async (config) => ({
    data: payload, status: 200, statusText: 'OK', headers: {}, config,
  });
  const request = async (method) => {
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader: (name, value) => { headers[name] = value; },
      end(body) { this.body = JSON.parse(body); },
    };
    await treasury3m({ method }, res);
    return { status: res.statusCode, body: res.body, headers };
  };
  const success = await request('GET');
  assert.equal(success.status, 200);
  assert.deepEqual(success.body, fred);
  assert.match(success.headers['Cache-Control'], /s-maxage=/);
  assert.equal((await request('POST')).status, 405);
  payload = 'observation_date,ANOTHER_SERIES\n2026-12-04,3.2\n';
  const unavailable = await request('GET');
  assert.equal(unavailable.status, 502);
  assert.equal(unavailable.headers['Cache-Control'], 'no-store');
});
