export const VPIN_BUCKET_BTC = 5;
export const VPIN_WINDOW_SIZE = 50;
export const VPIN_ALERT_LEVEL = 0.7;
export const VPIN_MAX_GAP_MS = 30_000;

export function createVpin({ bucketBtc = VPIN_BUCKET_BTC, windowSize = VPIN_WINDOW_SIZE } = {}) {
  const buckets = [];
  let filled = 0;
  let imbalance = 0;
  let lastId = null;
  let timestamp = null;

  function addTrade({ id, qty, isTakerSell, timestamp: tradeTime }) {
    if (!Number.isSafeInteger(id) || !Number.isFinite(qty) || qty <= 0 ||
        typeof isTakerSell !== 'boolean' || !Number.isFinite(tradeTime) || tradeTime <= 0) return;
    if (lastId !== null && id <= lastId) return;
    if (lastId !== null && (id !== lastId + 1 || tradeTime - timestamp > VPIN_MAX_GAP_MS)) {
      buckets.length = 0;
      filled = 0;
      imbalance = 0;
    }
    lastId = id;
    timestamp = Math.max(timestamp ?? 0, tradeTime);

    // A single large trade can replace the entire rolling window.
    const retainedTradeVolume = bucketBtc * (windowSize + 1);
    if (qty > retainedTradeVolume) qty = retainedTradeVolume + qty % bucketBtc;
    while (qty > 0) {
      const volume = Math.min(qty, bucketBtc - filled);
      filled += volume;
      imbalance += isTakerSell ? -volume : volume;
      qty -= volume;
      if (filled >= bucketBtc - 1e-10) {
        buckets.push(Math.min(1, Math.abs(imbalance) / bucketBtc));
        if (buckets.length > windowSize) buckets.shift();
        filled = 0;
        imbalance = 0;
      }
    }
  }

  function read() {
    return {
      value: buckets.length === windowSize ? buckets.reduce((sum, value) => sum + value, 0) / windowSize : null,
      completedBuckets: buckets.length,
      timestamp,
    };
  }
  return { addTrade, read };
}
