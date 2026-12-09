import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { buildChartData, mergeDailyPositioning } from './binancePositioning.js';
import { parseBinancePositioningDay } from './binancePositioningArchive.js';
import { loadOkxPositioning } from './okxPositioningSource.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const point = (timestamp, value) => ({ timestamp, value });

test('LOGIC-005 both 24H charts use the same clock and expose trailing and interior gaps', () => {
  const right = Date.UTC(2026, 11, 6, 15);
  const end = right + 10 * 60_000;
  const oi = buildChartData('24H', {
    oi: [point(right - 5 * HOUR, 101), point(right - 3 * HOUR, 103)],
  }, [{ key: 'oi' }], end);
  const ls = buildChartData('24H', {
    accounts: [point(right - HOUR, 1.1), point(right, 1.2)],
  }, [{ key: 'accounts' }], end);
  assert.equal(oi.labels.length, 24);
  assert.deepEqual(oi.labels, ls.labels);
  assert.deepEqual(oi.datasets[0].data.slice(-6), [101, null, 103, null, null, null]);
  assert.deepEqual(ls.datasets[0].data.slice(-3), [null, 1.1, 1.2]);
});

test('LOGIC-005 the daily slot rolls at UTC midnight without borrowing a future point', () => {
  const midnight = Date.UTC(2026, 11, 7);
  const history = { oi: [point(midnight - 2 * DAY, 101), point(midnight, 102)] };
  const series = [{ key: 'oi' }];
  const previousDay = buildChartData('30D', history, series, midnight - 1);
  const newDay = buildChartData('30D', history, series, midnight);
  assert.deepEqual(previousDay.datasets[0].data.slice(-2), [101, null]);
  assert.deepEqual(newDay.datasets[0].data.slice(-3), [101, null, 102]);
});

test('Binance archive uses the account and position ratio columns from the requested UTC day', () => {
  const date = '2026-09-10';
  const bytes = zipSync({
    [`BTCUSDT-metrics-${date}.csv`]: strToU8([
      'create_time,symbol,count_toptrader_long_short_ratio,sum_toptrader_long_short_ratio,count_long_short_ratio',
      '2026-09-09 23:55:00,BTCUSDT,4,4,4',
      '2026-09-10 00:05:00,BTCUSDT,9,1.1,1.3',
      '2026-09-10 00:10:00,BTCUSDT,9,1.2,1.4',
    ].join('\r\n')),
  });
  assert.deepEqual(parseBinancePositioningDay(bytes, date), {
    timestamp: Date.UTC(2026, 8, 10, 0, 5), accounts: 1.3, positions: 1.1,
  });
});

test('90D charts favor the REST snapshot for overlapping UTC dates and retain missing days', () => {
  const today = Date.UTC(2026, 11, 7);
  const seam = today - 29 * DAY;
  const accounts = mergeDailyPositioning(
    [point(seam - 2 * DAY + HOUR / 12, 1.2), point(seam + HOUR / 12, 1.5)],
    [point(seam, 1.6), point(today, 1.7)],
  );
  const result = buildChartData('90D', { accounts }, [{ key: 'accounts' }], today + HOUR);
  assert.equal(result.labels.length, 90);
  assert.deepEqual(result.datasets[0].data.slice(-32, -29), [1.2, null, 1.6]);
  assert.equal(result.datasets[0].data.at(-1), 1.7);
});

test('OKX returns partial daily history, including a single real point without interpolating', async (t) => {
  const today = Date.UTC(2026, 11, 9);
  const mock = t.mock.method(globalThis, 'fetch', async (url) => {
    const { searchParams } = new URL(url);
    assert.equal(searchParams.get('instId'), 'BTC-USDT-SWAP');
    assert.equal(searchParams.get('period'), '1Dutc');
    assert.equal(searchParams.get('limit'), '90');
    return Response.json({ code: '0', data: [[String(today - DAY), '1.25'], [String(today), '']] });
  });
  const points = await loadOkxPositioning('90D');
  assert.equal(mock.mock.callCount(), 1);
  assert.deepEqual(points, [point(today - DAY, 1.25)]);
  const result = buildChartData('90D', { okx: points }, [{ key: 'okx' }], today + HOUR);
  assert.equal(result.datasets[0].data.length, 90);
  assert.equal(result.datasets[0].data.filter(Number.isFinite).length, 1);
  assert.deepEqual(result.datasets[0].data.slice(-3), [null, 1.25, null]);
});

test('OKX uses the oldest hourly timestamp as the next page boundary and preserves the first page if interrupted', async (t) => {
  const start = Date.UTC(2026, 11, 2, 1);
  const recent = Array.from({ length: 100 }, (_, index) => [String(start + index * HOUR), '1.2']).reverse();
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { searchParams } = new URL(url);
    requests.push(Object.fromEntries(searchParams));
    return searchParams.has('end')
      ? new Response(null, { status: 503 })
      : Response.json({ code: '0', data: recent });
  });
  const points = await loadOkxPositioning('7D');
  assert.deepEqual(requests.map(({ limit, end }) => [limit, end]), [['100', undefined], ['68', String(start)]]);
  assert.equal(points.length, 100);
  assert.equal(points[0].timestamp, start);
});
