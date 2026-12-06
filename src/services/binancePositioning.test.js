import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChartData } from './binancePositioning.js';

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
