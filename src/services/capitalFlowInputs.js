import {
  calculateSpotFuturesVolumeRatio,
  selectAlignedSpotFuturesVolumes,
} from './spotFlowEngine.js';

const finite = (value) => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function normalizeCvdHistory(payload) {
  if (Array.isArray(payload)) return { points: payload, windowNetDelta: null, asOf: payload.at(-1)?.time ?? null };
  if (Array.isArray(payload?.points)) {
    return {
      points: payload.points,
      windowNetDelta: finite(payload.windowNetDelta),
      asOf: payload.asOf ?? payload.points.at(-1)?.time ?? null,
    };
  }
  return { points: [], windowNetDelta: null, asOf: null };
}

function sumVolume(points, field) {
  return points.reduce((sum, point) => sum + (finite(point?.[field]) ?? 0), 0);
}

export function buildCapitalFlowInputs({
  cvdHistory,
  futuresStream,
  cvdHistorySpot,
  spotStream,
  oiHistory,
  openInterest,
  allowStreamFallback = true,
  expectedOiPoints = 24,
}) {
  const normalized = normalizeCvdHistory(cvdHistory);
  const historyBuy = sumVolume(normalized.points, 'buyVol');
  const historySell = sumVolume(normalized.points, 'sellVol');
  const liveSessionCvd = allowStreamFallback ? (finite(futuresStream?.sessionCvd) ?? 0) : null;
  const liveSessionBuy = allowStreamFallback ? (finite(futuresStream?.sessionBuyVolume) ?? finite(futuresStream?.buyVolume) ?? 0) : 0;
  const liveSessionSell = allowStreamFallback ? (finite(futuresStream?.sessionSellVolume) ?? finite(futuresStream?.sellVolume) ?? 0) : 0;
  const historyNet = normalized.windowNetDelta
    ?? (normalized.points.at(-1)?.cumulativeWithinWindow)
    ?? (historyBuy - historySell);
  const hasHistory = normalized.points.length > 0;
  const buyVolume = hasHistory ? historyBuy : liveSessionBuy;
  const sellVolume = hasHistory ? historySell : liveSessionSell;
  const totalVolume = buyVolume + sellVolume;
  // The immutable horizon payload is authoritative. Session stream is a fallback only for 24h;
  // adding it blindly would double-count trades already included by the latest refresh.
  const netDelta = totalVolume > 0 ? (hasHistory ? (finite(historyNet) ?? 0) : liveSessionCvd) : null;
  const cvdRatioPct = totalVolume > 0 && netDelta != null ? (netDelta / totalVolume) * 100 : null;

  // Spot volume & delta
  const normalizedSpot = normalizeCvdHistory(cvdHistorySpot);
  const historyBuySpot = sumVolume(normalizedSpot.points, 'buyVol');
  const historySellSpot = sumVolume(normalizedSpot.points, 'sellVol');
  const liveSessionCvdSpot = allowStreamFallback ? (finite(spotStream?.sessionCvd) ?? 0) : null;
  const liveSessionBuySpot = allowStreamFallback ? (finite(spotStream?.sessionBuyVolume) ?? finite(spotStream?.buyVolume) ?? 0) : 0;
  const liveSessionSellSpot = allowStreamFallback ? (finite(spotStream?.sessionSellVolume) ?? finite(spotStream?.sellVolume) ?? 0) : 0;
  const historyNetSpot = normalizedSpot.windowNetDelta
    ?? (normalizedSpot.points.at(-1)?.cumulativeWithinWindow)
    ?? (historyBuySpot - historySellSpot);
  const hasHistorySpot = normalizedSpot.points.length > 0;
  const buyVolumeSpot = hasHistorySpot ? historyBuySpot : liveSessionBuySpot;
  const sellVolumeSpot = hasHistorySpot ? historySellSpot : liveSessionSellSpot;
  const totalVolumeSpot = buyVolumeSpot + sellVolumeSpot;
  const spotNetDelta = totalVolumeSpot > 0
    ? (hasHistorySpot ? (finite(historyNetSpot) ?? 0) : (allowStreamFallback && spotStream ? liveSessionCvdSpot : null))
    : null;
  const spotCvdRatioPct = totalVolumeSpot > 0 && spotNetDelta != null ? (spotNetDelta / totalVolumeSpot) * 100 : null;

  const validOi = (Array.isArray(oiHistory) ? oiHistory : [])
    .map((point) => ({ value: finite(point?.sumOpenInterest), time: finite(point?.timestamp) }))
    .filter((point) => point.value > 0);
  const firstOi = validOi[0]?.value ?? null;
  const lastOi = finite(openInterest) ?? validOi.at(-1)?.value ?? null;
  const oiChangePct = firstOi > 0 && lastOi > 0 ? ((lastOi - firstOi) / firstOi) * 100 : null;
  const cvdCoverage = hasHistory ? Math.min(100, (normalized.points.length / Math.max(1, expectedOiPoints)) * 100) : 0;
  const oiCoverage = Math.min(100, (validOi.length / Math.max(1, expectedOiPoints)) * 100);
  const alignedVolumes = selectAlignedSpotFuturesVolumes({
    hasFuturesHistory: hasHistory,
    futuresHistoryVol: historyBuy + historySell,
    futuresSessionVol: liveSessionBuy + liveSessionSell,
    hasSpotHistory: hasHistorySpot,
    spotHistoryVol: historyBuySpot + historySellSpot,
    spotSessionVol: liveSessionBuySpot + liveSessionSellSpot,
  });
  const spotVolumeRatio = calculateSpotFuturesVolumeRatio({
    spotQuoteVol: alignedVolumes.spotQuoteVol,
    futuresQuoteVol: alignedVolumes.futuresQuoteVol,
  });

  return {
    netDelta,
    cvdRatioPct,
    spotNetDelta,
    spotCvdRatioPct,
    totalVolume,
    totalVolumeSpot,
    spotVolumeRatio,
    oiChangePct,
    coveragePct: Math.min(cvdCoverage, oiCoverage),
    cvdAsOf: normalized.asOf,
    oiAsOf: validOi.at(-1)?.time ?? null,
    hasHistory,
    hasHistorySpot,
  };
}
