const DAY_MS = 86_400_000;
const FUNDING_EPSILON = 1e-12; // Percentage points, for rounding error in the weighted mean.
export const LEVERAGE_VENUES = ['Binance', 'Bybit', 'OKX', 'Bitget', 'Hyperliquid'];

export function finiteNumber(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function positiveNumber(value) {
  const number = finiteNumber(value);
  return number > 0 ? number : null;
}

export function normalizeVenueSnapshot({ code, oiBtc, oiUsd, markPrice, spotVolumeUsd, fundingRate, fundingHours }) {
  const btc = positiveNumber(oiBtc);
  const mark = positiveNumber(markPrice);
  const usd = positiveNumber(oiUsd) ?? (btc !== null && mark !== null ? btc * mark : null);
  if (btc === null || usd === null) return null;

  const rate = finiteNumber(fundingRate);
  const hours = positiveNumber(fundingHours);
  return {
    code,
    oiBtc: btc,
    oiUsd: usd,
    spotVolumeUsd: positiveNumber(spotVolumeUsd),
    fundingPct8h: rate !== null && hours !== null ? rate * (8 / hours) * 100 : null,
  };
}

export function normalizeMetricHistory(rows) {
  const points = new Map();
  for (const row of rows ?? []) {
    const timestamp = positiveNumber(row?.timestamp);
    const value = finiteNumber(row?.value);
    if (timestamp !== null && value !== null && value >= 0) points.set(timestamp, { timestamp, value });
  }
  return [...points.values()].sort((a, b) => a.timestamp - b.timestamp);
}

export function summarizeBaseline(venues, histories, now, { days = 30, minimumVenues = 3, closedOnly = false } = {}) {
  const today = Math.floor(now / DAY_MS) * DAY_MS;
  const end = closedOnly ? today - DAY_MS : today;
  const window = Array.from({ length: days }, (_, index) => end - (days - 1 - index) * DAY_MS);
  const minimumDays = Math.ceil(days * 0.9);
  const eligible = [];
  for (const code of LEVERAGE_VENUES) {
    const venue = venues.find((snapshot) => snapshot.code === code);
    if (!venue) continue;
    const points = new Map((histories[venue.code] ?? [])
      .filter(({ timestamp, value }) => value > 0 && timestamp <= now)
      .map(({ timestamp, value }) => [Math.floor(timestamp / DAY_MS) * DAY_MS, value]));
    const availableDays = window.filter((day) => points.has(day));
    if (availableDays.length >= minimumDays && availableDays.at(-1) >= end - DAY_MS) {
      eligible.push({ venue, points });
    }
  }

  if (eligible.length < minimumVenues) return null;
  let cohort = [];
  let sharedDays = [];
  // At most five venues. Rank subsets by venue count, shared days, then configured venue order.
  for (let mask = (1 << eligible.length) - 1; mask > 0; mask -= 1) {
    const group = eligible.filter((_, index) => mask & (1 << (eligible.length - 1 - index)));
    if (group.length < minimumVenues || group.length < cohort.length) continue;
    const days = window.filter((day) => group.every(({ points }) => points.has(day)));
    if (days.length < minimumDays || days.at(-1) < end - DAY_MS) continue;
    if (group.length > cohort.length || days.length > sharedDays.length) {
      cohort = group;
      sharedDays = days;
    }
  }
  if (!cohort.length) return null;
  const observations = sharedDays.map((day) => cohort.reduce((total, { points }) => total + points.get(day), 0));

  const current = cohort.reduce((total, { venue }) => total + venue.oiBtc, 0);
  const below = observations.filter((value) => value < current).length;
  const equal = observations.filter((value) => value === current).length;
  const peak = Math.max(...observations);
  return {
    venues: cohort.map(({ venue }) => venue.code),
    sampleDays: observations.length,
    percentile: 100 * (below + equal / 2) / observations.length,
    drawdownPct: Math.max(0, 100 * (1 - current / peak)),
    ...(closedOnly ? { currentOiBtc: current, peakOiBtc: peak } : {}),
  };
}

function classifyRisk(baseline, weightedFundingPct8h, fundingCoverage, fundingCount, oiToSpot, spotCount) {
  if (!baseline || weightedFundingPct8h === null || fundingCount < 3 || fundingCoverage < 0.8 || spotCount < 3) {
    return 'INSUFFICIENT_DATA';
  }
  if (baseline.percentile >= 90 && oiToSpot >= 2 &&
      (weightedFundingPct8h >= 0.04 - FUNDING_EPSILON || weightedFundingPct8h <= -0.025 + FUNDING_EPSILON)) return 'CASCADE_RISK';
  if (baseline.percentile >= 75 || oiToSpot >= 1.5 ||
      weightedFundingPct8h >= 0.025 - FUNDING_EPSILON || weightedFundingPct8h <= -0.015 + FUNDING_EPSILON) return 'HEATED';
  return 'CALM';
}

export function buildLeverageStress(snapshots, histories, now = Date.now()) {
  const venues = snapshots.filter(Boolean);
  const totalOiBtc = venues.reduce((total, venue) => total + venue.oiBtc, 0);
  const totalOiUsd = venues.reduce((total, venue) => total + venue.oiUsd, 0);
  const fundingVenues = venues.filter((venue) => venue.fundingPct8h !== null);
  const fundingOi = fundingVenues.reduce((total, venue) => total + venue.oiUsd, 0);
  const weightedFundingPct8h = fundingOi > 0
    ? fundingVenues.reduce((total, venue) => total + venue.fundingPct8h * venue.oiUsd, 0) / fundingOi
    : null;
  const fundingCoverage = totalOiUsd > 0 ? fundingOi / totalOiUsd : 0;
  const spotVenues = venues.filter((venue) => venue.spotVolumeUsd !== null);
  const spotVolume = spotVenues.reduce((total, venue) => total + venue.spotVolumeUsd, 0);
  const oiToSpot = spotVolume > 0
    ? spotVenues.reduce((total, venue) => total + venue.oiUsd, 0) / spotVolume
    : null;
  const baseline = summarizeBaseline(venues, histories, now);

  return {
    venues, timestamp: now,
    totalOiBtc: totalOiBtc || null,
    totalOiUsd: totalOiUsd || null,
    weightedFundingPct8h, fundingCoverage, fundingCount: fundingVenues.length,
    oiToSpot, spotVenues: spotVenues.map((venue) => venue.code),
    baseline,
    risk: classifyRisk(baseline, weightedFundingPct8h, fundingCoverage, fundingVenues.length, oiToSpot, spotVenues.length),
  };
}
