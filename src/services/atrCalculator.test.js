import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateWilderATR } from './atrCalculator.js';

function kline(index, high, low, close, closeTime) {
  return [index, String(close), String(high), String(low), String(close), '0', closeTime];
}

test('ATR excludes the currently-forming Futures candle', () => {
  const now = 1_000_000;
  const closed = Array.from({ length: 20 }, (_, index) => kline(index, 102 + index, 100 + index, 101 + index, now - (20 - index) * 1000));
  const baseline = calculateWilderATR(closed, 14, now);
  const withOpenSpike = calculateWilderATR([...closed, kline(21, 10_000, 1, 5_000, now + 10_000)], 14, now);
  assert.equal(withOpenSpike.value, baseline.value);
  assert.equal(withOpenSpike.lastClosedCandleTime, baseline.lastClosedCandleTime);
});
