import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCoinbasePremium,
  calculateSpotFuturesVolumeRatio,
  selectAlignedSpotFuturesVolumes,
  classifyOrderBookComparison,
  aggregateOrderBookSnapshots,
} from './spotFlowEngine.js';

test('calculateCoinbasePremium computes USD and percentage premium and classifies regimes', () => {
  const strong = calculateCoinbasePremium({
    coinbasePrice: 100080,
    binanceSpotPrice: 100000,
    binanceFuturesPrice: 100020,
  });
  assert.equal(strong.regime, 'STRONG_PREMIUM');
  assert.equal(strong.tone, 'bullish');
  assert.ok(Math.abs(strong.premiumUsd - 80) < 1e-6);
  assert.ok(Math.abs(strong.premiumPct - 0.08) < 1e-6);
  assert.ok(Math.abs(strong.cbVsFuturesUsd - 60) < 1e-6);

  const discount = calculateCoinbasePremium({
    coinbasePrice: 99920,
    binanceSpotPrice: 100000,
  });
  assert.equal(discount.regime, 'STRONG_DISCOUNT');
  assert.equal(discount.tone, 'bearish');

  const missing = calculateCoinbasePremium({ coinbasePrice: null, binanceSpotPrice: 100000 });
  assert.equal(missing.regime, 'UNAVAILABLE');
  assert.equal(missing.premiumPct, null);
});

test('calculateSpotFuturesVolumeRatio computes share %, ratio and regime', () => {
  const spotHeavy = calculateSpotFuturesVolumeRatio({
    spotQuoteVol: 4_000_000_000,
    futuresQuoteVol: 6_000_000_000,
  });
  assert.equal(spotHeavy.regime, 'SPOT_HEAVY');
  assert.equal(spotHeavy.tone, 'bullish');
  assert.ok(Math.abs(spotHeavy.spotSharePct - 40) < 1e-6);
  assert.ok(Math.abs(spotHeavy.futuresSharePct - 60) < 1e-6);
  assert.ok(Math.abs(spotHeavy.spotToFuturesRatio - (4 / 6)) < 1e-6);

  const futuresDom = calculateSpotFuturesVolumeRatio({
    spotQuoteVol: 1_000_000_000,
    futuresQuoteVol: 9_000_000_000,
  });
  assert.equal(futuresDom.regime, 'FUTURES_DOMINANT');
  assert.equal(futuresDom.tone, 'warning');
  assert.ok(Math.abs(futuresDom.spotSharePct - 10) < 1e-6);

  const invalid = calculateSpotFuturesVolumeRatio({ spotQuoteVol: 0, futuresQuoteVol: 0 });
  assert.equal(invalid.regime, 'UNAVAILABLE');
});

test('classifyOrderBookComparison detects Spot vs Futures divergence and confluence', () => {
  assert.equal(
    classifyOrderBookComparison({ obiPercent: -22 }, { obiPercent: 18 }).state,
    'SPOT_BID_SUPPORT'
  );
  assert.equal(
    classifyOrderBookComparison({ obiPercent: 25 }, { obiPercent: -15 }).state,
    'FUTURES_BID_SPOOF_RISK'
  );
  assert.equal(
    classifyOrderBookComparison({ obiPercent: 16 }, { obiPercent: 21 }).state,
    'CONFLUENCE_BID'
  );
});

test('LOGIC-002: aggregateOrderBookSnapshots avoids 60000 fallback when primary fails and caps book levels by limit', () => {
  const sources = [
    { tag: 'BIN', scale: 1, isPrimary: true },
    { tag: 'BYB', scale: 1 },
    { tag: 'COIN', scale: 1 },
  ];
  const results = [
    { bids: [], asks: [] }, // primary Binance down
    {
      bids: [['3000', '10'], ['2999', '5'], ['2998', '999']],
      asks: [['3002', '5'], ['3003', '5'], ['3004', '999']],
    },
    {
      bids: [['3001', '5'], ['3000', '5'], ['2999', '999']],
      asks: [['3002', '5'], ['3003', '5'], ['3004', '999']],
    },
  ];

  // limit = 2 must exclude level-3 whale rows (qty 999) and compute midPrice ~3001 from Bybit
  const res = aggregateOrderBookSnapshots({ results, sources, market: 'spot', limit: 2 });
  assert.ok(res);
  assert.equal(res.bestBid, 3000);
  assert.equal(res.bestAsk, 3002);
  assert.ok(res.spread > 0 && res.spread < 0.1);
  assert.equal(res.bidVolBtc, 25);
  assert.equal(res.askVolBtc, 20);
  assert.equal(res.bidVolUsd, Math.round(25 * 3001));
  assert.equal(res.askVolUsd, Math.round(20 * 3001));

  const allDown = aggregateOrderBookSnapshots({
    results: [{ bids: [], asks: [] }, { bids: [], asks: [] }, { bids: [], asks: [] }],
    sources,
    market: 'spot',
    limit: 2,
  });
  assert.equal(allDown, null);
});

test('LOGIC-005: selectAlignedSpotFuturesVolumes rejects mixed 24H vs short-session horizons', () => {
  const mismatched = selectAlignedSpotFuturesVolumes({
    hasFuturesHistory: true,
    futuresHistoryVol: 10_000_000_000,
    futuresSessionVol: 5_000_000,
    hasSpotHistory: false,
    spotHistoryVol: 0,
    spotSessionVol: 1_000_000,
  });
  assert.equal(mismatched.aligned, false);
  assert.equal(mismatched.horizon, 'MISMATCH');
  assert.equal(calculateSpotFuturesVolumeRatio(mismatched).regime, 'UNAVAILABLE');

  const aligned24h = selectAlignedSpotFuturesVolumes({
    hasFuturesHistory: true,
    futuresHistoryVol: 7_000_000_000,
    futuresSessionVol: 0,
    hasSpotHistory: true,
    spotHistoryVol: 3_000_000_000,
    spotSessionVol: 0,
  });
  assert.equal(aligned24h.aligned, true);
  assert.equal(aligned24h.horizon, '24H');
  assert.ok(Math.abs(calculateSpotFuturesVolumeRatio(aligned24h).spotSharePct - 30) < 1e-6);

  const alignedSession = selectAlignedSpotFuturesVolumes({
    hasFuturesHistory: false,
    futuresHistoryVol: 0,
    futuresSessionVol: 6_000_000,
    hasSpotHistory: false,
    spotHistoryVol: 0,
    spotSessionVol: 4_000_000,
  });
  assert.equal(alignedSession.aligned, true);
  assert.equal(alignedSession.horizon, 'SESSION');
  assert.ok(Math.abs(calculateSpotFuturesVolumeRatio(alignedSession).spotSharePct - 40) < 1e-6);
});
