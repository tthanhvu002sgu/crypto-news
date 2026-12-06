/**
 * Pure calculation & normalization engine for Spot Buying Pressure:
 * - Coinbase Premium Index (Coinbase Spot USD vs Binance Spot USDT)
 * - Spot / Futures Volume Ratio
 * - Multi-Exchange Spot vs Futures Taker Flow & Session CVD
 * - Spot vs Futures Order Book Imbalance comparison
 *
 * Zero React/DOM dependencies; safe for Node tests and browser bundles.
 */

const finite = (value) => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Calculates Coinbase Premium Index between Coinbase Spot and Binance Spot/Futures.
 */
export function calculateCoinbasePremium({
  coinbasePrice,
  binanceSpotPrice,
  binanceFuturesPrice = null,
  usdtUsdRate = 1,
} = {}) {
  const cb = finite(coinbasePrice);
  const bnSpot = finite(binanceSpotPrice);
  const bnFut = finite(binanceFuturesPrice);
  const fx = finite(usdtUsdRate);
  const effectiveFx = fx != null && fx > 0.9 && fx < 1.1 ? fx : 1;

  if (cb == null || cb <= 0 || bnSpot == null || bnSpot <= 0) {
    return {
      coinbasePrice: cb,
      binanceSpotPrice: bnSpot,
      binanceFuturesPrice: bnFut,
      premiumUsd: null,
      premiumPct: null,
      cbVsFuturesUsd: null,
      cbVsFuturesPct: null,
      regime: 'UNAVAILABLE',
      label: 'Chưa có dữ liệu Coinbase',
      tone: 'neutral',
    };
  }

  const normalizedBinanceSpot = bnSpot * effectiveFx;
  const premiumUsd = cb - normalizedBinanceSpot;
  const premiumPct = (premiumUsd / normalizedBinanceSpot) * 100;

  const cbVsFuturesUsd = bnFut != null && bnFut > 0 ? cb - bnFut * effectiveFx : null;
  const cbVsFuturesPct = bnFut != null && bnFut > 0 ? (cbVsFuturesUsd / (bnFut * effectiveFx)) * 100 : null;

  let regime = 'NEUTRAL';
  let label = 'Cân bằng USD / USDT';
  let tone = 'neutral';

  if (premiumPct >= 0.05) {
    regime = 'STRONG_PREMIUM';
    label = 'Lực mua Spot Mỹ mạnh';
    tone = 'bullish';
  } else if (premiumPct >= 0.015) {
    regime = 'MILD_PREMIUM';
    label = 'Coinbase dương nhẹ';
    tone = 'constructive';
  } else if (premiumPct <= -0.05) {
    regime = 'STRONG_DISCOUNT';
    label = 'Áp lực bán Spot Mỹ';
    tone = 'bearish';
  } else if (premiumPct <= -0.015) {
    regime = 'MILD_DISCOUNT';
    label = 'Coinbase chiết khấu nhẹ';
    tone = 'warning';
  }

  return {
    coinbasePrice: cb,
    binanceSpotPrice: bnSpot,
    binanceFuturesPrice: bnFut,
    premiumUsd,
    premiumPct,
    cbVsFuturesUsd,
    cbVsFuturesPct,
    regime,
    label,
    tone,
  };
}

/**
 * Computes Spot vs Futures Volume Ratio & Market Share (%).
 */
export function calculateSpotFuturesVolumeRatio({
  spotQuoteVol,
  futuresQuoteVol,
} = {}) {
  const spotVol = finite(spotQuoteVol);
  const futuresVol = finite(futuresQuoteVol);

  if (spotVol == null || futuresVol == null || spotVol < 0 || futuresVol < 0 || (spotVol + futuresVol) <= 0) {
    return {
      spotQuoteVol: spotVol,
      futuresQuoteVol: futuresVol,
      totalQuoteVol: null,
      spotToFuturesRatio: null,
      spotSharePct: null,
      futuresSharePct: null,
      regime: 'UNAVAILABLE',
      label: 'Chưa đủ dữ liệu volume',
      tone: 'neutral',
    };
  }

  const totalQuoteVol = spotVol + futuresVol;
  const spotSharePct = (spotVol / totalQuoteVol) * 100;
  const futuresSharePct = 100 - spotSharePct;
  const spotToFuturesRatio = futuresVol > 0 ? spotVol / futuresVol : null;

  let regime = 'BALANCED';
  let label = 'Spot / Perp cân bằng';
  let tone = 'constructive';

  if (spotSharePct >= 32) {
    regime = 'SPOT_HEAVY';
    label = 'Tỷ trọng Spot cao';
    tone = 'bullish';
  } else if (spotSharePct < 18) {
    regime = 'FUTURES_DOMINANT';
    label = 'Phái sinh chiếm tỷ trọng lớn';
    tone = 'warning';
  }

  return {
    spotQuoteVol: spotVol,
    futuresQuoteVol: futuresVol,
    totalQuoteVol,
    spotToFuturesRatio,
    spotSharePct,
    futuresSharePct,
    regime,
    label,
    tone,
  };
}

/**
 * Selects Spot & Futures quote volumes only when both sides share the same time horizon
 * (either both 24H history klines, or both live session streams).
 */
export function selectAlignedSpotFuturesVolumes({
  hasFuturesHistory,
  futuresHistoryVol,
  futuresSessionVol,
  hasSpotHistory,
  spotHistoryVol,
  spotSessionVol,
} = {}) {
  if (hasFuturesHistory && hasSpotHistory) {
    return {
      aligned: true,
      horizon: '24H',
      spotQuoteVol: spotHistoryVol,
      futuresQuoteVol: futuresHistoryVol,
    };
  }
  if (!hasFuturesHistory && !hasSpotHistory) {
    return {
      aligned: true,
      horizon: 'SESSION',
      spotQuoteVol: spotSessionVol,
      futuresQuoteVol: futuresSessionVol,
    };
  }
  return {
    aligned: false,
    horizon: 'MISMATCH',
    spotQuoteVol: null,
    futuresQuoteVol: null,
  };
}

/**
 * Compares Futures OBI vs Spot OBI for combined Order Book diagnostics.
 */
export function classifyOrderBookComparison(futuresOb, spotOb) {
  const fObi = finite(futuresOb?.obiPercent);
  const sObi = finite(spotOb?.obiPercent);

  if (fObi == null || sObi == null) {
    return {
      state: 'PENDING',
      label: 'Đang đồng bộ Spot vs Futures OBI',
      tone: 'neutral',
    };
  }

  const threshold = 10;
  const fBull = fObi >= threshold;
  const fBear = fObi <= -threshold;
  const sBull = sObi >= threshold;
  const sBear = sObi <= -threshold;

  if (sBull && fBull) {
    return { state: 'CONFLUENCE_BID', label: 'Spot + Futures Bid áp đảo', tone: 'bullish' };
  }
  if (sBear && fBear) {
    return { state: 'CONFLUENCE_ASK', label: 'Spot + Futures Ask đè giá', tone: 'bearish' };
  }
  if (sBull && fBear) {
    return { state: 'SPOT_BID_SUPPORT', label: 'Spot kê đỡ giá · Futures Ask dày', tone: 'constructive' };
  }
  if (sBear && fBull) {
    return { state: 'FUTURES_BID_SPOOF_RISK', label: 'Futures Bid dày · Spot bán chờ', tone: 'warning' };
  }
  if (sBull) {
    return { state: 'SPOT_BID_LEAD', label: 'Spot Bid nhỉnh hơn', tone: 'constructive' };
  }
  if (sBear) {
    return { state: 'SPOT_ASK_HEAVY', label: 'Spot Ask dày hơn', tone: 'warning' };
  }
  return { state: 'BALANCED', label: 'Sổ lệnh Spot / Futures cân bằng', tone: 'neutral' };
}

/**
 * Aggregates raw multi-exchange order book responses into normalized OBI + depth metrics.
 * Slices each venue book to at most `limit` levels and falls back to the first valid venue
 * when the primary source fails instead of substituting a hardcoded price constant.
 */
export function aggregateOrderBookSnapshots({
  results = [],
  sources = [],
  market = 'futures',
  limit = 100,
} = {}) {
  const cap = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : null;

  let totalBidVol = 0;
  let totalAskVol = 0;
  let refBestBid = 0;
  let refBestAsk = 0;
  let refMinBid = 0;
  let refMaxAsk = 0;
  let refIsPrimary = false;

  const exchanges = results.map((r, idx) => {
    const src = sources[idx] || {};
    const rawBids = Array.isArray(r?.bids) ? r.bids : [];
    const rawAsks = Array.isArray(r?.asks) ? r.asks : [];
    const bids = cap ? rawBids.slice(0, cap) : rawBids;
    const asks = cap ? rawAsks.slice(0, cap) : rawAsks;

    const scale = finite(src.scale) && src.scale > 0 ? src.scale : 1;
    const bidVol = bids.reduce((sum, entry) => sum + (parseFloat(entry?.[1]) || 0) * scale, 0);
    const askVol = asks.reduce((sum, entry) => sum + (parseFloat(entry?.[1]) || 0) * scale, 0);

    totalBidVol += bidVol;
    totalAskVol += askVol;

    const bestBid = bids.length > 0 ? (parseFloat(bids[0]?.[0]) || 0) : 0;
    const bestAsk = asks.length > 0 ? (parseFloat(asks[0]?.[0]) || 0) : 0;
    const minBid = bids.length > 0 ? (parseFloat(bids[bids.length - 1]?.[0]) || 0) : 0;
    const maxAsk = asks.length > 0 ? (parseFloat(asks[asks.length - 1]?.[0]) || 0) : 0;

    if (bestBid > 0 && bestAsk > 0 && (src.isPrimary || (!refIsPrimary && refBestBid <= 0))) {
      refBestBid = bestBid;
      refBestAsk = bestAsk;
      refMinBid = minBid;
      refMaxAsk = maxAsk;
      if (src.isPrimary) refIsPrimary = true;
    }

    const tot = bidVol + askVol;
    const exObi = tot > 0 ? ((bidVol - askVol) / tot) * 100 : 0;
    return {
      name: src.tag || src.name || `EX${idx + 1}`,
      obi: parseFloat(exObi.toFixed(1)),
      hasData: tot > 0,
    };
  });

  const total = totalBidVol + totalAskVol;
  if (total <= 0 || refBestBid <= 0 || refBestAsk <= 0) {
    return null;
  }

  const obi = (totalBidVol - totalAskVol) / total;
  const spread = ((refBestAsk - refBestBid) / refBestBid) * 100;
  const midPrice = (refBestBid + refBestAsk) / 2;
  const bidVolUsd = totalBidVol * midPrice;
  const askVolUsd = totalAskVol * midPrice;

  return {
    market,
    obi: parseFloat(obi.toFixed(4)),
    obiPercent: parseFloat((obi * 100).toFixed(1)),
    spread: parseFloat(spread.toFixed(4)),
    bestBid: refBestBid,
    bestAsk: refBestAsk,
    minBid: refMinBid,
    maxAsk: refMaxAsk,
    bidVolBtc: parseFloat(totalBidVol.toFixed(2)),
    askVolBtc: parseFloat(totalAskVol.toFixed(2)),
    bidVolUsd: Math.round(bidVolUsd),
    askVolUsd: Math.round(askVolUsd),
    signal: obi > 0.15 ? 'BUY PRESSURE' : obi < -0.15 ? 'SELL PRESSURE' : 'BALANCED',
    signalCls: obi > 0.15 ? 'text-emerald' : obi < -0.15 ? 'text-rose' : 'text-slate-400',
    exchanges,
  };
}
