import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { calculateStablecoinSupplyDelta, fetchStablecoinSupplyHistory, getStablecoinSupplyDelta } from './stablecoinSupply.js';

const DAY = 86_400;
const TODAY = Date.UTC(2026, 11, 6) / 1000;
const LATEST = TODAY - DAY;
const NOW = (TODAY + 3600) * 1000;
const row = (date, supply) => ({
  date: String(date), totalCirculating: { peggedUSD: supply, peggedEUR: 900 },
  totalCirculatingUSD: { peggedUSD: 150 },
});

test('contradictory observations for the same UTC baseline are unavailable regardless of order', () => {
  const rows = [row(LATEST, 120), row(LATEST - 30 * DAY, 100), row(LATEST - 30 * DAY, 110), row(LATEST - 90 * DAY, 150)];
  for (const history of [rows, [...rows].reverse()]) {
    const result = calculateStablecoinSupplyDelta(history, NOW);
    assert.equal(result.windows[0].deltaUsd, null);
    assert.equal(result.windows[1].deltaUsd, -30);
  }
});

test('compares exact UTC dates for 30D and 90D using circulating USD-pegged supply', () => {
  const result = calculateStablecoinSupplyDelta([
    row(LATEST - 30 * DAY, '100'), row(TODAY, 500),
    row(LATEST - 90 * DAY, 160), row(LATEST, 120),
  ], NOW);
  const { history, ...summary } = result;
  assert.equal(history.length, 90);
  assert.equal(history[0].date, LATEST - 89 * DAY);
  assert.deepEqual(history.at(-2), { date: LATEST - DAY, delta30: null, delta90: null });
  assert.deepEqual(history.at(-1), { date: LATEST, delta30: 20, delta90: -40 });
  assert.deepEqual(summary, {
    date: LATEST, supplyUsd: 120, windows: [
      { days: 30, baselineDate: LATEST - 30 * DAY, deltaUsd: 20, deltaPct: 20 },
      { days: 90, baselineDate: LATEST - 90 * DAY, deltaUsd: -40, deltaPct: -25 },
    ],
  });
});

test('retains zero change and leaves missing exact baselines unavailable', () => {
  const result = calculateStablecoinSupplyDelta([
    row(LATEST, 120), row(LATEST - 30 * DAY, 120), row(LATEST - 91 * DAY, 100),
    row(LATEST - 90 * DAY, 0), row(LATEST - 90 * DAY, null), row(LATEST - 90 * DAY, true),
    row(LATEST - 90 * DAY + 1, 70),
  ], NOW);
  assert.equal(result.windows[0].deltaUsd, 0);
  assert.equal(result.windows[0].deltaPct, 0);
  assert.equal(result.windows[1].deltaUsd, null);
  assert.equal(result.windows[1].deltaPct, null);
  assert.equal(calculateStablecoinSupplyDelta([row(TODAY, 100), row(LATEST, '')], NOW), null);
});

test('shares concurrent history requests, caches the computed view and flags an outdated source', async (t) => {
  t.mock.method(Date, 'now', () => NOW);
  const original = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = original; });
  let calls = 0;
  axios.defaults.adapter = async (config) => {
    calls++;
    assert.equal(config.url, 'https://stablecoins.llama.fi/stablecoincharts/all');
    return { data: [row(TODAY - 4 * DAY, 120)], status: 200, statusText: 'OK', headers: {}, config };
  };
  const [history, snapshot] = await Promise.all([fetchStablecoinSupplyHistory(), getStablecoinSupplyDelta()]);
  assert.equal(history.length, 1);
  assert.equal(snapshot.isStale, true);
  assert.equal((await getStablecoinSupplyDelta()).supplyUsd, 120);
  assert.equal(calls, 1);
});
