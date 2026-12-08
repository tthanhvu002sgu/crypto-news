import axios from 'axios';
import { fetchCached } from '../utils/cache.js';

const DAY_SECONDS = 86_400;
export const STABLECOIN_SUPPLY_REFRESH_MS = 60 * 60_000;
const HISTORY_URL = 'https://stablecoins.llama.fi/stablecoincharts/all';
let historyRequest;

export function fetchStablecoinSupplyHistory() {
  if (!historyRequest) {
    historyRequest = axios.get(HISTORY_URL, { timeout: 8000 })
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error('Invalid DefiLlama stablecoin history');
        return data;
      })
      .finally(() => { historyRequest = null; });
  }
  return historyRequest;
}

export function calculateStablecoinSupplyDelta(rows, now = Date.now()) {
  const today = Math.floor(now / (DAY_SECONDS * 1000)) * DAY_SECONDS;
  const byDay = new Map();
  const conflicted = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    const date = Number(row?.date);
    const rawSupply = row?.totalCirculating?.peggedUSD;
    const supply = typeof rawSupply === 'number' || typeof rawSupply === 'string' ? Number(rawSupply) : NaN;
    if (!Number.isInteger(date) || date <= 0 || date % DAY_SECONDS !== 0 || date >= today ||
      !Number.isFinite(supply) || supply <= 0) continue;
    if (conflicted.has(date)) continue;
    if (byDay.has(date) && byDay.get(date) !== supply) {
      byDay.delete(date);
      conflicted.add(date);
    } else {
      byDay.set(date, supply);
    }
  }
  let latest = 0;
  for (const date of byDay.keys()) latest = Math.max(latest, date);
  if (!latest) return null;
  const supplyUsd = byDay.get(latest);
  const windows = [30, 90].map((days) => {
    const baselineDate = latest - days * DAY_SECONDS;
    const baseline = byDay.get(baselineDate);
    const deltaUsd = baseline === undefined ? null : supplyUsd - baseline;
    return { days, baselineDate, deltaUsd, deltaPct: deltaUsd === null ? null : deltaUsd / baseline * 100 };
  });
  const history = Array.from({ length: 90 }, (_, index) => {
    const date = latest - (89 - index) * DAY_SECONDS;
    const supply = byDay.get(date);
    const delta = (days) => {
      const baseline = byDay.get(date - days * DAY_SECONDS);
      return supply === undefined || baseline === undefined ? null : supply - baseline;
    };
    return { date, delta30: delta(30), delta90: delta(90) };
  });
  return { date: latest, supplyUsd, windows, history };
}

export async function getStablecoinSupplyDelta() {
  const snapshot = await fetchCached('stablecoin_supply_delta_v2', async () => (
    calculateStablecoinSupplyDelta(await fetchStablecoinSupplyHistory())
  ), STABLECOIN_SUPPLY_REFRESH_MS, null, null, false, 24 * STABLECOIN_SUPPLY_REFRESH_MS);
  if (!snapshot) return null;
  const today = Math.floor(Date.now() / (DAY_SECONDS * 1000)) * DAY_SECONDS;
  return { ...snapshot, isStale: snapshot.isStale || today - snapshot.date > 3 * DAY_SECONDS };
}
