import { finiteNumber } from './leverageStressEngine.js';
import { parseEtfDateToUtc } from '../utils/etfFlows.js';
import staticFlowHistory from '../data/etfFlowHistoryStatic.json' with { type: 'json' };

const DAY_MS = 86_400_000;
const TARGET_DAYS = 90;
const QUOTE_MAX_AGE_MS = 2 * 60_000;
const QUOTE_CLOCK_SKEW_MS = 30_000;
const MAX_QUOTED_SPREAD_PCT = 0.5;
const UNWIND_THRESHOLD_PP = 1;
const BUNDLED_ETF_END = parseEtfDateToUtc(staticFlowHistory.at(-1)?.date)?.getTime() ?? 0;

export function rankCarryFutures(instruments, now) {
  return (Array.isArray(instruments) ? instruments : []).flatMap((item) => {
    const expiry = finiteNumber(item?.expiration_timestamp);
    const days = (expiry - now) / DAY_MS;
    if (item?.kind !== 'future' || item.is_active !== true || item.price_index !== 'btc_usd' ||
      !/^BTC-\d{1,2}[A-Z]{3}\d{2}$/.test(item.instrument_name) || days < 60 || days > 120) return [];
    return [{ instrument: item.instrument_name, expiry, targetDistance: Math.abs(days - TARGET_DAYS) }];
  }).sort((a, b) => a.targetDistance - b.targetDistance || a.expiry - b.expiry || a.instrument.localeCompare(b.instrument));
}

export function normalizeCarryQuote(contract, ticker, now) {
  if (ticker?.instrument_name !== contract.instrument || ticker.state !== 'open') return null;
  const timestamp = finiteNumber(ticker.timestamp);
  const spot = finiteNumber(ticker.index_price);
  const bid = finiteNumber(ticker.best_bid_price);
  const ask = finiteNumber(ticker.best_ask_price);
  if (!(timestamp > 0 && spot > 0 && bid > 0 && ask >= bid) ||
    timestamp > now + QUOTE_CLOCK_SKEW_MS || now - timestamp > QUOTE_MAX_AGE_MS) return null;
  const future = (bid + ask) / 2;
  const quotedSpreadPct = (ask - bid) / future * 100;
  if (quotedSpreadPct > MAX_QUOTED_SPREAD_PCT) return null;
  return { instrument: contract.instrument, expiry: contract.expiry, timestamp, future, spot, quotedSpreadPct };
}

export function normalizeCarryTreasury(observation, now) {
  const treasuryDay = /^\d{4}-\d{2}-\d{2}$/.test(observation?.date ?? '') ? parseEtfDateToUtc(observation.date) : null;
  const rate = finiteNumber(observation?.value);
  return rate !== null && treasuryDay && treasuryDay.getTime() <= now && now - treasuryDay.getTime() <= 7 * DAY_MS
    ? { date: observation.date, rate } : null;
}

export function buildCryptoCarry(quote, observation, now) {
  const treasury = normalizeCarryTreasury(observation, now);
  const dte = quote ? (quote.expiry - Math.min(quote.timestamp, now)) / DAY_MS : null;
  const basis = quote && dte >= 60 && dte <= 120 && now - quote.timestamp <= QUOTE_MAX_AGE_MS &&
    quote.timestamp <= now + QUOTE_CLOCK_SKEW_MS
    ? { ...quote, dte, basisPct: ((quote.future - quote.spot) / quote.spot) * 100 * 365 / dte }
    : null;
  const carrySpreadPp = basis && treasury ? basis.basisPct - treasury.rate : null;
  let status = 'INSUFFICIENT_DATA';
  if (carrySpreadPp !== null) status = carrySpreadPp <= UNWIND_THRESHOLD_PP + 1e-10 ? 'BASIS_UNWIND_RISK' : 'CARRY_ABOVE_THRESHOLD';
  return { basis, treasury, carrySpreadPp, status, asOf: now };
}

const isFallback = (data) => data?.isFallback === true || data?.status === 'FALLBACK' || data?.source === 'STATIC_BUNDLE';

export function summarizeCarryContext(cot, etfHistory, now) {
  let positioning = null;
  if (!isFallback(cot)) {
    const latest = cot?.history?.[0] ?? cot;
    const previous = cot?.history?.[1];
    const day = parseEtfDateToUtc(latest?.rawDate ?? latest?.date);
    const priorDay = parseEtfDateToUtc(previous?.rawDate ?? previous?.date);
    const net = finiteNumber(latest?.leveragedFunds?.net);
    const short = finiteNumber(latest?.leveragedFunds?.short);
    const priorShort = finiteNumber(previous?.leveragedFunds?.short);
    if (day && day.getTime() <= now && now - day.getTime() <= 10 * DAY_MS && net !== null) {
      const weekly = priorDay ? (day - priorDay) / DAY_MS : null;
      const shortChange = weekly >= 5 && weekly <= 10 && short >= 0 && priorShort >= 0 && short !== null && priorShort !== null
        ? short - priorShort : null;
      positioning = { net, shortChange, date: day.toISOString().slice(0, 10) };
    }
  }

  let etf = null;
  if (Array.isArray(etfHistory) && !isFallback(etfHistory)) {
    const byDay = new Map();
    for (const row of etfHistory) {
      const day = parseEtfDateToUtc(row?.date, new Date(now).getUTCFullYear() % 100);
      const flow = finiteNumber(row?.flow);
      if (day && day.getTime() <= now && flow !== null && !isFallback(row)) byDay.set(day.getTime(), flow);
    }
    const sessions = [...byDay.entries()].sort(([a], [b]) => b - a).slice(0, 5);
    // Array properties such as isFallback are lost when the dashboard persists ETF history as JSON.
    if (sessions.length === 5 && sessions[0][0] > BUNDLED_ETF_END &&
        now - sessions[0][0] <= 7 * DAY_MS && now - sessions[4][0] <= 14 * DAY_MS) {
      etf = {
        netFlowM: sessions.reduce((sum, [, value]) => sum + value, 0),
        date: new Date(sessions[0][0]).toISOString().slice(0, 10),
      };
    }
  }
  return { positioning, etf };
}
