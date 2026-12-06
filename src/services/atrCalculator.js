function finiteNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function calculateWilderATR(rawKlines, period = 14, now = Date.now()) {
  const closed = (Array.isArray(rawKlines) ? rawKlines : [])
    .filter((row) => Array.isArray(row) && finiteNumber(row[6]) != null && finiteNumber(row[6]) <= now)
    .map((row) => ({ high: finiteNumber(row[2]), low: finiteNumber(row[3]), close: finiteNumber(row[4]), closeTime: finiteNumber(row[6]) }))
    .filter((row) => row.high != null && row.low != null && row.close != null);

  if (closed.length < period + 1) return { value: null, lastClosedCandleTime: closed.at(-1)?.closeTime ?? null };
  const trueRanges = [];
  for (let index = 1; index < closed.length; index += 1) {
    const candle = closed[index];
    const previousClose = closed[index - 1].close;
    trueRanges.push(Math.max(candle.high - candle.low, Math.abs(candle.high - previousClose), Math.abs(candle.low - previousClose)));
  }
  if (trueRanges.length < period) return { value: null, lastClosedCandleTime: closed.at(-1)?.closeTime ?? null };

  let atr = trueRanges.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  for (let index = period; index < trueRanges.length; index += 1) atr = ((atr * (period - 1)) + trueRanges[index]) / period;
  return { value: Number(atr.toFixed(2)), lastClosedCandleTime: closed.at(-1)?.closeTime ?? null };
}
