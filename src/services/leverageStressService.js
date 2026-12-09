import axios from 'axios';
import { LONG_SHORT_RANGES, POSITIONING_RANGES, positioningWindow } from './binancePositioning.js';
import { fetchCached } from '../utils/cache.js';
import { getBtcPerpDepthBands, getCoinalyzeLiquidationHistory, getLongShortRatio, getOIHistory } from './api.js';
import {
  buildLeverageStress, finiteNumber, normalizeMetricHistory, normalizeVenueSnapshot, summarizeBaseline,
} from './leverageStressEngine.js';
import { ADL_VENUES, buildAdlStress } from './adlStressEngine.js';
import { GITHUB_RAW_BASE } from './scannerConfig.js';

const SYMBOL = 'BTCUSDT';
const BINANCE = 'https://fapi.binance.com';
const BYBIT = 'https://api.bybit.com/v5/market';
const OKX = 'https://www.okx.com/api/v5';
const BITGET = 'https://api.bitget.com/api/v3/market';
const BITGET_PERP = { category: 'USDT-FUTURES', symbol: SYMBOL };
const OKX_SWAP = { instId: 'BTC-USDT-SWAP' };
const HOUR = 3_600_000;
const OI_MAX_AGE = 5 * 60_000;
const FUNDING_MAX_AGE = 10 * 60_000;
const SPOT_MAX_AGE = 10 * 60_000;
const MAX_CLOCK_SKEW = 30_000;
export const LEVERAGE_REFRESH_MS = 120_000;
const pending = new Map();

function cached(key, fetchData, ttl, maxStale, force = false) {
  const existing = pending.get(key);
  if (existing) return existing;
  const request = fetchCached(key, fetchData, ttl, null, null, force, maxStale)
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

async function get(url, params, timeout = 6000) {
  try {
    return (await axios.get(url, { params, timeout })).data;
  } catch {
    return null;
  }
}

const firstBybit = (data) => data?.retCode === 0 ? data.result?.list?.[0] : null;
const firstOkx = (data) => data?.code === '0' ? data.data?.[0] : null;
const firstBitget = (data) => data?.code === '00000' ? data.data?.[0] : null;
// Both venues expose long + short OI in their aggregate fields.
const oneSide = (single, both) => finiteNumber(single) ?? ((finiteNumber(both) ?? 0) / 2);

async function getTimed(url, params, { parse = (data) => data, sourceTime, responseTime } = {}) {
  const payload = await get(url, params);
  const data = parse(payload);
  return {
    data,
    sourceAt: sourceTime ? finiteNumber(sourceTime(data)) : undefined,
    responseAt: responseTime ? finiteNumber(responseTime(payload)) : null,
    receivedAt: Date.now(),
  };
}

function freshTiming(reading, maxAge, now) {
  // null means the endpoint has a data timestamp but this response omitted or invalidated it.
  if (!reading?.data || reading.sourceAt === null) return null;
  const time = reading.sourceAt ?? reading.responseAt ?? reading.receivedAt;
  if (time <= 0 || time > now + MAX_CLOCK_SKEW || now - time > maxAge) return null;
  return { sourceAt: reading.sourceAt ?? null, responseAt: reading.responseAt ?? null, receivedAt: reading.receivedAt };
}

function normalizeLiveSnapshot(quote, { oi, mark = oi, funding, spot }, now = Date.now()) {
  const oiTiming = freshTiming(oi, OI_MAX_AGE, now);
  if (!oiTiming) return null;
  const markTiming = freshTiming(mark, OI_MAX_AGE, now);
  const fundingTiming = freshTiming(funding, FUNDING_MAX_AGE, now);
  const spotTiming = freshTiming(spot, SPOT_MAX_AGE, now);
  const snapshot = normalizeVenueSnapshot({
    ...quote,
    markPrice: markTiming ? quote.markPrice : null,
    fundingRate: fundingTiming ? quote.fundingRate : null,
    spotVolumeUsd: spotTiming ? quote.spotVolumeUsd : null,
  });
  return snapshot && {
    ...snapshot,
    timing: {
      oi: oiTiming,
      funding: snapshot.fundingPct8h === null ? null : fundingTiming,
      spot: snapshot.spotVolumeUsd === null ? null : spotTiming,
    },
  };
}

async function binanceSnapshot() {
  const [oi, funding, intervals, spot] = await Promise.all([
    getTimed(`${BINANCE}/fapi/v1/openInterest`, { symbol: SYMBOL }, { sourceTime: (data) => data?.time }),
    getTimed(`${BINANCE}/fapi/v1/premiumIndex`, { symbol: SYMBOL }, { sourceTime: (data) => data?.time }),
    cached('leverage_binance_funding_intervals_v1', () => get(`${BINANCE}/fapi/v1/fundingInfo`), HOUR, HOUR),
    getTimed('https://data-api.binance.vision/api/v3/ticker/24hr', { symbol: SYMBOL }, { sourceTime: (data) => data?.closeTime }),
  ]);
  const adjustment = Array.isArray(intervals) ? intervals.find(({ symbol }) => symbol === SYMBOL) : null;
  return normalizeLiveSnapshot({
    code: 'Binance', oiBtc: oi.data?.openInterest, markPrice: funding.data?.markPrice,
    fundingRate: funding.data?.lastFundingRate,
    fundingHours: Array.isArray(intervals) ? adjustment?.fundingIntervalHours ?? 8 : null,
    spotVolumeUsd: spot.data?.quoteVolume,
  }, { oi, mark: funding, funding, spot });
}

async function bybitSnapshot() {
  const bybitTicker = { parse: firstBybit, responseTime: (payload) => payload?.time };
  const [ticker, spot] = await Promise.all([
    getTimed(`${BYBIT}/tickers`, { category: 'linear', symbol: SYMBOL }, bybitTicker),
    getTimed(`${BYBIT}/tickers`, { category: 'spot', symbol: SYMBOL }, bybitTicker),
  ]);
  const { data } = ticker;
  return normalizeLiveSnapshot({
    code: 'Bybit', oiBtc: oneSide(data?.singleOpenInterest, data?.openInterest),
    oiUsd: oneSide(data?.singleOpenInterestValue, data?.openInterestValue), markPrice: data?.markPrice,
    fundingRate: data?.fundingRate, fundingHours: data?.fundingIntervalHour,
    spotVolumeUsd: spot.data?.turnover24h,
  }, { oi: ticker, funding: ticker, spot });
}

async function okxSnapshot() {
  const okxTicker = { parse: firstOkx, sourceTime: (data) => data?.ts };
  const [oi, funding, spot] = await Promise.all([
    getTimed(`${OKX}/public/open-interest`, { instType: 'SWAP', ...OKX_SWAP }, okxTicker),
    getTimed(`${OKX}/public/funding-rate`, OKX_SWAP, {
      parse: firstOkx, responseTime: (payload) => firstOkx(payload)?.ts,
    }),
    getTimed(`${OKX}/market/ticker`, { instId: 'BTC-USDT' }, okxTicker),
  ]);
  const fundingTime = finiteNumber(funding.data?.fundingTime);
  const nextFundingTime = finiteNumber(funding.data?.nextFundingTime);
  const fundingHours = fundingTime > 0 && nextFundingTime > fundingTime ? (nextFundingTime - fundingTime) / HOUR : null;
  return normalizeLiveSnapshot({
    code: 'OKX', oiBtc: oi.data?.oiCcy, oiUsd: oi.data?.oiUsd, fundingRate: funding.data?.fundingRate,
    fundingHours, spotVolumeUsd: spot.data?.volCcy24h,
  }, { oi, funding, spot });
}

async function bitgetSnapshot() {
  const bitgetTicker = { parse: firstBitget, sourceTime: (data) => data?.ts };
  const [ticker, funding, spot] = await Promise.all([
    getTimed(`${BITGET}/tickers`, BITGET_PERP, bitgetTicker),
    getTimed(`${BITGET}/current-fund-rate`, BITGET_PERP, {
      parse: firstBitget, responseTime: (payload) => payload?.requestTime,
    }),
    getTimed(`${BITGET}/tickers`, { category: 'SPOT', symbol: SYMBOL }, bitgetTicker),
  ]);
  return normalizeLiveSnapshot({
    code: 'Bitget', oiBtc: oneSide(ticker.data?.oneSideOpenInterest, ticker.data?.openInterest),
    markPrice: ticker.data?.markPrice,
    fundingRate: funding.data?.fundingRate, fundingHours: funding.data?.fundingRateInterval,
    spotVolumeUsd: spot.data?.turnover24h,
  }, { oi: ticker, funding, spot });
}

async function hyperliquidSnapshot() {
  try {
    const { data } = await axios.post('https://api.hyperliquid.xyz/info', { type: 'metaAndAssetCtxs' }, { timeout: 6000 });
    const index = data?.[0]?.universe?.findIndex(({ name }) => name === 'BTC');
    const btc = data?.[1]?.[index];
    const reading = { data: btc, receivedAt: Date.now() };
    return normalizeLiveSnapshot({
      code: 'Hyperliquid', oiBtc: btc?.openInterest, markPrice: btc?.markPx,
      fundingRate: btc?.funding, fundingHours: 1,
    }, { oi: reading, funding: reading });
  } catch {
    return null;
  }
}

export async function getBinancePositioningHistory(metric, range, force = false) {
  const { period, limit, ttl } = POSITIONING_RANGES[range];
  const maxStale = 3 * ttl;
  const history = await cached(`btc_positioning_v2_${metric}_${range}`, async () => {
    const payload = await (metric === 'oi'
      ? getOIHistory(SYMBOL, period, limit)
      : metric === 'accounts'
        ? getLongShortRatio(SYMBOL, period, limit)
        : get(`${BINANCE}/futures/data/topLongShortPositionRatio`, { symbol: SYMBOL, period, limit }));
    const rows = Array.isArray(payload) ? payload : [];
    const now = Date.now();
    const points = positioningWindow(normalizeMetricHistory(rows.map((row) => ({
      timestamp: row?.timestamp, value: metric === 'oi' ? row?.sumOpenInterest : row?.longShortRatio,
    }))), range, now);
    return points.length ? { points, expiresAt: now + maxStale, isStale: false } : null;
  }, ttl, maxStale, force);
  const now = Date.now();
  if (!history || history.expiresAt < now) return null;
  const points = positioningWindow(history.points, range, now);
  return points.length ? { ...history, points } : null;
}

export async function getBybitLongShortHistory(range, force = false) {
  const { period, limit, ttl } = LONG_SHORT_RANGES[range];
  const maxStale = 3 * ttl;
  return cached(`btc_bybit_long_short_${range}`, async () => {
    const payload = await get(`${BYBIT}/account-ratio`, { category: 'linear', symbol: SYMBOL, period, limit });
    const rows = payload?.retCode === 0 && Array.isArray(payload.result?.list) ? payload.result.list : [];
    const now = Date.now();
    const points = positioningWindow(normalizeMetricHistory(rows.flatMap((row) => {
      const long = finiteNumber(row?.buyRatio);
      const short = finiteNumber(row?.sellRatio);
      return long !== null && long >= 0 && short > 0
        ? [{ timestamp: row.timestamp, value: long / short }] : [];
    })), range, now);
    return points.length ? { points, expiresAt: now + maxStale, isStale: false } : null;
  }, ttl, maxStale, force);
}

export async function getOkxLongShortHistory(range, force = false) {
  const { period, ttl } = LONG_SHORT_RANGES[range];
  const maxStale = 3 * ttl;
  return cached(`btc_okx_long_short_${range}`, async () => {
    const isPages = typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io');
    const live = isPages ? null : await get('/api/okx-positioning', { range }, 11_000);
    const snapshot = live?.points?.length ? null : await get(
      `${GITHUB_RAW_BASE}/codex/okx-positioning-data/okx-positioning.json`,
    );
    const rows = live?.points?.length ? live.points : snapshot?.[period === '1d' ? 'daily' : 'hourly'];
    const now = Date.now();
    const points = positioningWindow(normalizeMetricHistory(Array.isArray(rows) ? rows : []), range, now);
    return points.length ? { points, expiresAt: now + maxStale, isStale: false } : null;
  }, ttl, maxStale, force);
}

function okxHistoryUrl() {
  if (typeof window === 'undefined') return `${OKX}/rubik/stat/contracts/open-interest-history`;
  const { hostname } = window.location;
  // The OKX history endpoint omits CORS headers. Static Pages can still use the other histories.
  if (hostname.endsWith('.github.io')) return null;
  return '/api-okx-oi';
}

function getOiHistories(daily, venues = null) {
  const okxUrl = okxHistoryUrl();
  const limit = daily ? 30 : 8;
  const period = daily ? '1d' : '15m';
  const providers = {
    Bybit: async () => {
      const data = await get(`${BYBIT}/open-interest`, { category: 'linear', symbol: SYMBOL, intervalTime: daily ? '1d' : '15min', limit: daily ? limit : 100 });
      return data?.result?.list?.map((row) => ({
        timestamp: row.timestamp, value: oneSide(row.singleOpenInterest, row.openInterest),
      }));
    },
    OKX: async () => {
      if (!okxUrl) return null;
      const data = await get(okxUrl, { ...OKX_SWAP, period: daily ? '1Dutc' : '15m', limit });
      return data?.data?.map(([timestamp, , value]) => ({ timestamp, value }));
    },
    Bitget: async () => {
      const data = await get(`${BITGET}/open-interest-history`, { ...BITGET_PERP, period, limit });
      return data?.data?.list?.map((row) => ({
        timestamp: row.timestamp, value: oneSide(row.oneSideOpenInterest, row.openInterest),
      }));
    },
  };
  if (!daily) {
    providers.Binance = async () => {
      const rows = await getOIHistory(SYMBOL, period, 100);
      return Array.isArray(rows) ? rows.map((row) => ({ timestamp: row.timestamp, value: row.sumOpenInterest })) : [];
    };
  }
  return Promise.all([
    ...(daily ? [getBinancePositioningHistory('oi', '30D').then((history) => ['Binance', history?.points ?? null])] : []),
    ...Object.entries(providers).filter(([code]) => !venues || venues.includes(code)).map(async ([code, provider]) => {
      const points = await cached(`leverage_oi_history_v2_${code}_${period}`, async () => {
        const rows = await provider();
        const normalized = normalizeMetricHistory(rows).filter(({ value }) => value > 0);
        return normalized.length ? normalized : null;
      }, daily ? HOUR : 90_000, daily ? 24 * HOUR : 120_000);
      return [code, points];
    }),
  ]).then(Object.fromEntries);
}

export function getLeverageStress(force = false) {
  return cached('btc_leverage_stress_v2', async () => {
    const [settled, histories] = await Promise.all([
      Promise.allSettled([binanceSnapshot(), bybitSnapshot(), okxSnapshot(), bitgetSnapshot(), hyperliquidSnapshot()]),
      getOiHistories(true),
    ]);
    const snapshots = settled.map((result) => result.status === 'fulfilled' ? result.value : null);
    return snapshots.some(Boolean) ? buildLeverageStress(snapshots, histories) : null;
  }, LEVERAGE_REFRESH_MS, 2 * LEVERAGE_REFRESH_MS, force);
}

export async function getMarketFragilityInputs() {
  const [books, oiHistory] = await Promise.all([
    cached('fragility_book_bands_v1', getBtcPerpDepthBands, 60_000, 0),
    getOiHistories(false),
  ]);
  return { books: books ?? {}, oiHistory, now: Date.now() };
}

export async function getBtcOiBaseline90d() {
  const okxUrl = okxHistoryUrl();
  const [snapshot, histories] = await Promise.all([
    getLeverageStress(),
    cached('btc_oi_90d_history_v1', async () => {
      const [bybit, okx] = await Promise.all([
        get(`${BYBIT}/open-interest`, { category: 'linear', symbol: SYMBOL, intervalTime: '1d', limit: 92 }),
        okxUrl ? get(okxUrl, { ...OKX_SWAP, period: '1Dutc', limit: 92 }) : null,
      ]);
      const Bybit = normalizeMetricHistory(bybit?.result?.list?.map((row) => ({
        timestamp: row.timestamp, value: oneSide(row.singleOpenInterest, row.openInterest),
      })));
      const OKX = normalizeMetricHistory(okx?.data?.map(([timestamp, , value]) => ({ timestamp, value })));
      return Bybit.length || OKX.length ? { Bybit, OKX } : null;
    }, 10 * 60_000, 0),
  ]);
  if (!snapshot || snapshot.isStale || !histories) return null;
  return summarizeBaseline(snapshot.venues, histories, Date.now(), { days: 90, minimumVenues: 1, closedOnly: true });
}

export async function getBtcAdlStress() {
  const [premium, binance, bybit, histories] = await Promise.all([
    get(`${BINANCE}/fapi/v1/premiumIndex`, { symbol: SYMBOL }),
    get(`${BINANCE}/fapi/v2/ticker/price`, { symbol: SYMBOL }),
    get(`${BYBIT}/tickers`, { category: 'linear', symbol: SYMBOL }),
    getOiHistories(false, ADL_VENUES),
  ]);
  const indexTime = finiteNumber(premium?.time);
  const tradeTime = finiteNumber(binance?.time);
  const binanceQuote = indexTime > 0 && tradeTime > 0 && Math.abs(indexTime - tradeTime) <= 30_000
    ? { indexPrice: premium.indexPrice, lastPrice: binance.price, timestamp: Math.min(indexTime, tradeTime) } : null;
  return buildAdlStress({
    Binance: binanceQuote,
    Bybit: { ...firstBybit(bybit), timestamp: finiteNumber(bybit?.time) },
  }, histories, Date.now());
}

export async function getMarketFragilityLiquidations(apiKey) {
  const liquidation = await getCoinalyzeLiquidationHistory({
    apiKey, interval: '15min', lookbackDays: 2 / 24,
    matchedVenues: ['Binance', 'Bybit', 'OKX', 'Bitget'],
  });
  return liquidation ?? { ok: false, reason: 'REQUEST_FAILED' };
}
