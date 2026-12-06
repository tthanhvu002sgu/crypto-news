import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBtcTrendRegime } from './btcTrendRegime.js';

test('derives the BTC trend from daily closes for the AI report', () => {
  const dailyKlines = Array.from({ length: 250 }, (_, index) => ({
    close: 40000 + index * 220,
  }));

  const trend = calculateBtcTrendRegime(dailyKlines, 95000);

  assert.equal(trend.hasData, true);
  assert.ok(trend.ma50 > trend.ma200);
  assert.ok(trend.slope50 > 0);
  assert.equal(trend.regimeLabel, 'STRONG UPTREND');
});
