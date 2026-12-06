import { finiteNumber, LEVERAGE_VENUES } from './leverageStressEngine.js';

export const FRAGILITY_WINDOW_MS = 15 * 60_000;
const PUBLICATION_DELAY_MS = 2 * 60_000;
const LIVE_MAX_AGE_MS = 3 * 60_000;
const CLOCK_SKEW_MS = 30_000;
const BAND = 0.02;
const LIQUIDATION_FLOOR_USD = 1_000_000;

export function measureDepthBand({ bids, asks, btcPerUnit = 1 }) {
  const valid = (levels) => {
    if (!Array.isArray(levels)) return [];
    const parsed = [];
    for (const level of levels) {
      const price = finiteNumber(level?.[0]);
      const size = finiteNumber(level?.[1]);
      if (!(price > 0) || size === null || size < 0) return [];
      if (size > 0) parsed.push({ price, size });
    }
    return parsed;
  };
  const bidLevels = valid(bids);
  const askLevels = valid(asks);
  if (!bidLevels.length || !askLevels.length || !(btcPerUnit > 0)) return null;
  const bestBid = Math.max(...bidLevels.map(({ price }) => price));
  const bestAsk = Math.min(...askLevels.map(({ price }) => price));
  if (bestBid >= bestAsk) return null;

  const mid = (bestBid + bestAsk) / 2;
  const low = mid * (1 - BAND);
  const high = mid * (1 + BAND);
  const bidUsd = bidLevels.reduce((total, { price, size }) => total + (price >= low ? price * size * btcPerUnit : 0), 0);
  const askUsd = askLevels.reduce((total, { price, size }) => total + (price <= high ? price * size * btcPerUnit : 0), 0);
  return {
    bidUsd, askUsd,
    complete: bidLevels.some(({ price }) => price <= low) && askLevels.some(({ price }) => price >= high),
  };
}

const freshAt = (timestamp, now) =>
  Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now + CLOCK_SKEW_MS && now - timestamp <= LIVE_MAX_AGE_MS;

function summarizeDepth(snapshot, books, now) {
  const complete = [];
  const truncated = [];
  let observedBidUsd = 0;
  let observedAskUsd = 0;
  let availableOiUsd = 0;
  for (const venue of snapshot?.venues ?? []) {
    const book = books[venue.code];
    const oiAt = venue.timing?.oi?.sourceAt ?? venue.timing?.oi?.responseAt ?? venue.timing?.oi?.receivedAt;
    if (!(venue.oiUsd > 0) || !freshAt(oiAt, now)) continue;
    availableOiUsd += venue.oiUsd;
    if (!book || !freshAt(book.timestamp, now)) continue;
    if (book.complete) {
      complete.push({ venue, book });
    } else {
      truncated.push(venue.code);
      observedBidUsd += book.bidUsd;
      observedAskUsd += book.askUsd;
    }
  }
  const bidUsd = complete.reduce((total, { book }) => total + book.bidUsd, 0);
  const askUsd = complete.reduce((total, { book }) => total + book.askUsd, 0);
  const oiUsd = complete.reduce((total, { venue }) => total + venue.oiUsd, 0);
  const oiToBid = complete.length ? oiUsd / bidUsd : null;
  const oiToAsk = complete.length ? oiUsd / askUsd : null;
  return {
    bidUsd: complete.length ? bidUsd : null,
    askUsd: complete.length ? askUsd : null,
    oiToBid, oiToAsk,
    pressure: oiToBid !== null && oiToAsk !== null ? Math.max(oiToBid, oiToAsk) : null,
    oiCoverage: availableOiUsd > 0 ? oiUsd / availableOiUsd : null,
    venues: complete.map(({ venue }) => venue.code),
    truncated,
    truncatedDepth: truncated.length ? { bidUsd: observedBidUsd, askUsd: observedAskUsd } : null,
  };
}

function alignOpenInterest(oiHistory, edges, now) {
  return LEVERAGE_VENUES.flatMap((code) => {
    const points = oiHistory[code];
    if (!points?.length) return [];
    const oi = new Map();
    for (const point of points) {
      const edge = Math.round(point.timestamp / FRAGILITY_WINDOW_MS) * FRAGILITY_WINDOW_MS;
      const distance = Math.abs(point.timestamp - edge);
      const existing = oi.get(edge);
      if (point.timestamp <= now && distance <= CLOCK_SKEW_MS && point.value > 0 &&
          (!existing || distance < existing.distance)) {
        oi.set(edge, { value: point.value, distance });
      }
    }
    const samples = edges.map((edge) => oi.get(edge)?.value);
    return samples.slice(-2).every(Number.isFinite) ? [{ code, samples }] : [];
  });
}

function summarizeOpenInterest(cohort, edges) {
  if (cohort.length < 2) return null;
  const oi = edges.map((_, index) => {
    const values = cohort.map(({ samples }) => samples[index]);
    return values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) : null;
  });
  return {
    venues: cohort.map(({ code }) => code),
    end: edges.at(-1),
    oiDeltaPct: 100 * (oi[3] - oi[2]) / oi[2],
    previousOiDeltaPct: oi[1] === null ? null : 100 * (oi[2] - oi[1]) / oi[1],
    priorThirtyMinOiDeltaPct: oi[0] === null ? null : 100 * (oi[2] - oi[0]) / oi[0],
  };
}

function summarizeForcedFlow(aligned, liquidation, edges) {
  if (!liquidation?.ok || liquidation.isStale) return null;
  const buckets = new Map(liquidation.history.map((row) => [row.timestamp, row.byExchange]));
  const cohort = aligned.flatMap(({ code, samples }) => {
    const amounts = edges.slice(0, -1).map((edge) => buckets.get(edge)?.[code]?.totalUsd);
    return samples.every(Number.isFinite) && amounts.every((amount) => Number.isFinite(amount) && amount >= 0)
      ? [{ code, samples, amounts }] : [];
  });
  const oi = summarizeOpenInterest(cohort, edges);
  if (!oi) return null;
  const [first, previous, current] = edges.slice(0, -1)
    .map((_, index) => cohort.reduce((sum, { amounts }) => sum + amounts[index], 0));
  return {
    ...oi,
    liquidationUsd: current,
    previousLiquidationUsd: previous,
    priorMeanLiquidationUsd: (first + previous) / 2,
    priorPeakLiquidationUsd: Math.max(first, previous),
  };
}

export function buildMarketFragility({ snapshot, books = {}, oiHistory = {}, liquidation, now }) {
  const liveSnapshot = snapshot && !snapshot.isStale ? snapshot : null;
  const depth = summarizeDepth(liveSnapshot, books, now);
  const end = Math.floor((now - PUBLICATION_DELAY_MS) / FRAGILITY_WINDOW_MS) * FRAGILITY_WINDOW_MS;
  const edges = [3, 2, 1, 0].map((offset) => end - offset * FRAGILITY_WINDOW_MS);
  const aligned = alignOpenInterest(oiHistory, edges, now);
  const flow = summarizeForcedFlow(aligned, liquidation, edges);
  const oiChange = flow ?? summarizeOpenInterest(aligned, edges);
  const fragilityReady = depth.pressure !== null && liveSnapshot?.baseline != null &&
    freshAt(liveSnapshot.timestamp, now);
  const fragile = fragilityReady && depth.pressure >= 100 && liveSnapshot.baseline.percentile >= 75;
  let phase = 'INSUFFICIENT_DATA';
  if (flow) {
    const spike = flow.liquidationUsd >= 2 * flow.priorMeanLiquidationUsd;
    const sustained = flow.previousOiDeltaPct <= -0.5 && flow.previousLiquidationUsd >= LIQUIDATION_FLOOR_USD &&
      flow.liquidationUsd >= flow.previousLiquidationUsd * 0.5;
    if (flow.oiDeltaPct <= -0.5 && flow.liquidationUsd >= LIQUIDATION_FLOOR_USD && (spike || sustained)) {
      phase = 'CASCADING';
    } else if (flow.priorThirtyMinOiDeltaPct <= -1 && flow.priorPeakLiquidationUsd >= LIQUIDATION_FLOOR_USD &&
      flow.liquidationUsd <= flow.priorPeakLiquidationUsd * 0.5 && flow.oiDeltaPct >= -0.15) {
      phase = 'DELEVERAGED';
    }
  }
  if (phase === 'INSUFFICIENT_DATA') {
    if (fragile) phase = 'FRAGILE';
    else if (fragilityReady && flow) phase = 'NO_SIGNAL';
  }
  return { phase, depth, oiChange, flow, liquidationStatus: flow ? null : liquidation?.reason ?? (liquidation ? 'INCOMPLETE_WINDOWS' : null) };
}
