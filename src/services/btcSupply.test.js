import test from 'node:test';
import assert from 'node:assert/strict';
import { pairSupply, summarizeSupply, supplyReport } from './btcSupply.js';

test('pairs closed UTC days only and discards invalid or unmatched observations', () => {
  const profits = [4, 3, 2, 1, 5].map(i => ({ d: '2026-01-0' + i, supplyProfitBtc: i }));
  const losses = [0, null, -1, 2, 1].map((v,i) => ({ d: '2026-01-0' + (i+1), supplyLossBtc: v }));
  assert.deepEqual(pairSupply(profits, losses, '2026-01-05'), [['2026-01-01', 1, 0], ['2026-01-04', 4, 2]]);
  assert.deepEqual(pairSupply(profits, losses.slice(0, 1), '2026-01-05'), [['2026-01-01', 1, 0]]);
});

test('uses BTC weights, exact calendar comparisons and inclusive rank', () => {
  const s = summarizeSupply([
    ['2026-01-01', 1, 3], ['2026-01-24', 3, 1], ['2026-01-29', 1, 1], ['2026-01-31', 5, 5],
  ]);
  assert.equal(s.pct, 50);
  assert.equal(s.ratio, 1);
  assert.equal(s.percentile, 75);
  assert.deepEqual(s.changes, [null, -25, 25]);
  assert.match(supplyReport(s), /BGeometrics 2026-01-31/);
});

test('handles zero supply in loss and missing history without inventing ratios', () => {
  assert.equal(summarizeSupply([]), null);
  assert.equal(summarizeSupply([['2026-01-01', 5, 0]]).ratio, null);
});
