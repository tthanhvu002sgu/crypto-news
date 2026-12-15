import { macroBacktests } from '../data/macroBacktests.js';
import { backtestCapitalFlow } from './signalScoreboardService.js';
import { mergeDailyPositioning } from './binancePositioning.js';
import { buildMarketFragility } from './marketFragilityEngine.js';
import { calculateCorrelationMatrix } from './correlationEngine.js';
import { buildCapitalFlowInputs } from './capitalFlowInputs.js';
import { classifyCapitalFlow } from './capitalFlowEngine.js';
import { VPIN_MAX_GAP_MS, VPIN_WINDOW_SIZE, VPIN_ALERT_LEVEL, VPIN_BUCKET_BTC } from './vpinEngine.js';

const pick = (obj, keys) => obj && Object.fromEntries(keys.split(' ').map(k => [k, obj[k] ?? null]));
const list = value => Array.isArray(value) ? value : [];
const day = 86_400_000;
const num = value => typeof value === 'number' && Number.isFinite(value);

function positioning({ sources, now }, key, days) {
  const recent = sources[key];
  const archive = ['positions', 'accounts'].includes(key) && days === 90
    ? list(sources.archive).filter(x => num(x[key])).map(x => ({ timestamp: x.timestamp, value: x[key] })) : [];
  const points = mergeDailyPositioning(archive, list(recent?.points))
    .filter(p => num(p.value) && p.timestamp >= Math.floor(now / day) * day - (days - 1) * day && p.timestamp <= now);
  if (!points.length) return null;
  const first = points[0], last = points.at(-1);
  const values = points.map(p => p.value);
  return {
    daysObserved: values.length, partial: values.length < days, from: first.timestamp, to: last.timestamp,
    stale: Boolean(recent?.isStale || now - last.timestamp > 2 * day),
    first: first.value, latest: last.value, min: Math.min(...values), max: Math.max(...values),
    changePct: values.length > 1 && first.value > 0 ? 100 * (last.value / first.value - 1) : null,
  };
}

function intradayLs({ sources, now }) {
  return Object.entries({ top24: 'Binance Top Trader positions', bybit24: 'Bybit accounts', okx24: 'OKX accounts' })
    .flatMap(([key, venue]) => {
      const series = sources[key];
      const points = list(series?.points).filter(p => num(p.value) && p.timestamp > now - day && p.timestamp <= now);
      if (!points.length) return [];
      const last = points.at(-1);
      return [{ venue, n: points.length, latest: last.value, asOf: last.timestamp,
        change: points.length > 1 ? last.value - points[0].value : null,
        stale: Boolean(series.isStale || now - last.timestamp > 2 * 3600000) }];
    });
}

function flow({ data, sources, cvds, funding, basisPct, perp }, horizon, expectedOiPoints) {
  const [cvdHistory, cvdHistorySpot] = cvds[horizon];
  const oiHistory = horizon === '24H' ? data.oiHistory : sources[horizon === '7D' ? 'oi7' : 'oi30'];
  const candles = sources[horizon === '7D' ? 'price7' : 'price30'];
  const open = candles?.[0]?.open, close = candles?.at(-1)?.close;
  const priceChangePct = horizon === '24H' ? perp?.change ?? data.btc?.change
    : open > 0 && close > 0 ? 100 * (close / open - 1) : null;
  const inputs = buildCapitalFlowInputs({
    cvdHistory, cvdHistorySpot, oiHistory, openInterest: data.openInterest,
    allowStreamFallback: false, expectedOiPoints,
  });
  if (!inputs.hasHistory && !inputs.hasHistorySpot) return null;
  const verdict = classifyCapitalFlow({ ...inputs, priceChangePct, fundingRate: funding, basisPct: perp?.basisPct ?? basisPct, horizon });
  return {
    priceChangePct, ...pick(inputs, 'netDelta spotNetDelta cvdRatioPct spotCvdRatioPct oiChangePct coveragePct cvdAsOf oiAsOf'),
    ...pick(inputs.spotVolumeRatio, 'spotSharePct spotToFuturesRatio'),
    state: verdict.state, quality: verdict.quality?.level, spotAlignment: verdict.spotAlignment?.state,
  };
}

function ssr({ data, price }) {
  const { stablecoinTotal, ma200, stdDev200 } = data.ssrMa ?? {};
  const supply = stablecoinTotal || data.stablecoins?.total;
  if (!(price > 0 && supply > 0)) return null;
  const ratio = price * 19740000 / supply;
  return {
    ratio, btcSupplyAssumption: 19740000, denominatorUsd: supply,
    scope: stablecoinTotal ? 'DefiLlama' : 'USDT+USDC fallback',
    ma200, stdDev200, zScore: stablecoinTotal && ma200 > 0 && stdDev200 > 0 ? (ratio - ma200) / stdDev200 : null,
  };
}

function correlations({ sources }, days) {
  const raw = sources.correlations?.seriesMap ?? sources.correlations;
  if (!raw?.BTC?.length) return null;
  const { assets, matrix, sampleCounts } = calculateCorrelationMatrix(raw, days);
  const pairs = {};
  assets.forEach((a, i) => {
    for (const b of assets.slice(i + 1)) pairs[a + '_' + b] = [matrix[a][b], sampleCounts[a + '_' + b]];
  });
  return Object.values(pairs).some(([r]) => num(r)) ? pairs : null;
}

function vpin({ reading, futuresStatus, now }) {
  if (!reading) return null;
  const live = futuresStatus === 'connected' && reading.timestamp > 0 && now - reading.timestamp <= VPIN_MAX_GAP_MS;
  return { value: live ? reading.value : null, live, completedBuckets: reading.completedBuckets,
    bucketBtc: VPIN_BUCKET_BTC, required: VPIN_WINDOW_SIZE, alertLevel: VPIN_ALERT_LEVEL, timestamp: reading.timestamp };
}

function whales({ whaleTrades, now, futuresStatus }) {
  const trades = list(whaleTrades).filter(t => t.usdtVol >= 100000 && now - t.timestamp <= 3600000 && t.timestamp <= now);
  if (!trades.length) return null;
  const sum = side => trades.reduce((total, t) => total + (t.side === side ? t.usdtVol : 0), 0);
  return { futuresStatus, count: trades.length, buyUsd: sum('BUY'), sellUsd: sum('SELL'),
    largest: trades.sort((a,b) => b.usdtVol - a.usdtVol).slice(0, 4).map(t => pick(t, 'timestamp side price usdtVol')) };
}

function nodes(stream) {
  return list(stream?.volNodes).filter(n => num(n.buy) && num(n.sell))
    .sort((a,b) => b.buy + b.sell - a.buy - a.sell).slice(0, 4).map(n => [n.price, n.buy, n.sell]);
}

function options(analysis) {
  if (!analysis) return null;
  return {
    spot: analysis.meta?.underlyingPrice, netGex: analysis.gammaRegime?.netGexAtPrice,
    regime: analysis.gammaRegime?.regime, flip: analysis.gexFlipPrice,
    maxPain: analysis.maxPain?.maxPainPrice, pcr: analysis.pcr?.pcr,
    callWall: analysis.callWall?.strike, putWall: analysis.putWall?.strike,
    topAbsGex: [...list(analysis.gexByStrike)].sort((a,b) => Math.abs(b.netGex) - Math.abs(a.netGex))
      .slice(0, 6).map(row => [row.strike, row.netGex]),
  };
}

function fundingDetail({ multiFunding: f }) {
  if (!f?.validCount) return null;
  const venues = list(f.venues).filter(v => v?.status === 'OK');
  return {
    ...pick(f, 'timestamp isStale validCount avgFundingPct8h avgBasisPct crowdingRegime'),
    fundingSpreadPct: venues.length > 1 ? f.fundingSpreadPct : null,
    basisSpreadPct: venues.filter(v => num(v.basisPct)).length > 1 ? f.basisSpreadPct : null,
    venues: venues.map(v => pick(v, 'code fundingPct8h basisPct nextFundingTime')),
  };
}

function fragility({ sources: s, now }) {
  if (!s.depth) return null;
  const r = buildMarketFragility({ ...s.depth, snapshot: s.leverage, liquidation: s.forced, now });
  return { phase: r.phase, depth: pick(r.depth, 'bidUsd askUsd oiToBid oiToAsk pressure oiCoverage venues truncated'),
    forcedFlow: r.flow, oiChange: r.flow ? undefined : r.oiChange, liquidationStatus: r.liquidationStatus };
}

function scoreboard({ data, now }) {
  // The scoreboard fills empty categories with proxy returns. Never include
  // those categories, incomplete daily bars or unresolved horizons here.
  const bars = list(data.btcDailyKlinesAll).filter(row => {
    const start = new Date(row.time ?? row[0]).getTime();
    return row.isClosed !== false && (row.closeTime ?? start + day) < now;
  });
  return backtestCapitalFlow({ btcDailyKlinesAll: bars }).flatMap(group => {
    const stats = Object.values(group.horizons).filter(h => !h.isProxyHorizon && h.sampleSize > 0);
    return stats.length ? [{ signal: group.id, horizons: stats.map(h => [h.horizon, h.sampleSize, h.hitRate, h.medianReturn]) }] : [];
  });
}

function aum({ completedAum = [] }) {
  if (completedAum?.length < 2) return null;
  const first = completedAum[0], last = completedAum.at(-1);
  if (!(first.aum > 0 && last.aum > 0)) return null;
  return { from: first.date, to: last.date, observations: completedAum.length, startBnUsd: first.aum,
    endBnUsd: last.aum, changePct: (last.aum / first.aum - 1) * 100 };
}

// Short and full reports iterate the very same definitions. Never serialize
// App state or raw network responses. Keep long series bounded.
export const evidence = {
  scoreboard: ['Signal Scoreboard / historical candle proxy for OI & flow, fixed funding assumptions [horizon,n,hit %,median return %]', scoreboard],
  backtest: ['Macro SOP static backtests / historical only, USD', () => macroBacktests],
  perp: ['Binance Futures ticker / USDT', c => c.perp?.price > 0 ? pick(c.perp, 'price change markPrice indexPrice basisPct status') : null],
  rotation: ['Rotation context only / spot ETH SOL [USDT,24h %], LINK perpetual USDT', c => {
    const { ethTicker, solTicker, ethPrice, solPrice, linkPrice } = c.data;
    const quotes = { ETH: [ethTicker?.price ?? ethPrice?.price ?? ethPrice, ethTicker?.change],
      SOL: [solTicker?.price ?? solPrice?.price ?? solPrice, solTicker?.change], LINK: [linkPrice?.price ?? linkPrice] };
    for (const pair of Object.values(quotes)) if (!num(pair[0])) pair[0] = null;
    return Object.values(quotes).some(([price]) => num(price)) ? quotes : null;
  }],
  supply: ['Stablecoin Supply Delta / DefiLlama pegged USD (UTC seconds)', c => pick(c.sources.supply, 'date supplyUsd windows isStale')],
  ssr: ['BTC SSR Oscillator', ssr],
  blockTime: ['BTC minutes between blocks', c => c.data.onChain?.minutesBetweenBlocks],
  eth: ['ETH rotation only / MVRV derivatives', c => c.data.ethOnChainMetrics?.mvrv != null ? {
    ...pick(c.data.ethOnChainMetrics, 'date mvrv'), nupl: c.ethNupl, supplyInProfit: c.ethSupplyProfit,
  } : null],
  leverage: ['Leverage Stress / 30D baseline', c => c.sources.leverage && ({
    ...pick(c.sources.leverage, 'timestamp risk baseline totalOiBtc totalOiUsd weightedFundingPct8h fundingCoverage fundingCount oiToSpot spotVenues isStale'),
    venues: list(c.sources.leverage.venues).map(v => pick(v, 'code oiBtc oiUsd fundingPct8h spotVolumeUsd')),
  })],
  fragility: ['Market Fragility / depth ±2% / forced flow 15m', fragility],
  adl: ['ADL Stress proxy / 24h', c => pick(c.sources.adl, 'status end venues')],
  baseline: ['OI Baseline 90D / matched venues', c => pick(c.sources.baseline, 'venues sampleDays percentile drawdownPct currentOiBtc peakOiBtc')],
  carry: ['Crypto Carry / dated Deribit annualized basis vs T-Bill 3M (%)', c => pick(c.sources.carry, 'asOf basis treasury carrySpreadPp status')],
  intradayLs: ['L/S 24h / hourly observations', intradayLs],
  funding: ['Funding & perp basis by venue', fundingDetail],
  premium: ['Coinbase Premium / [time,%,USD]', ({ coinbase }) => coinbase && ({
    ...pick(coinbase, 'timestamp isStale premiumUsd avgPremiumPct24h avgPremiumUsd24h'),
    hourlyTimePctUsd: list(coinbase.history24h).slice(-24).map(p => [p.time, p.premiumPct, p.premiumUsd]),
  })],
  ...Object.fromEntries(Object.entries({
    accounts: 'Binance accounts L/S', positions: 'Binance Top Trader positions L/S',
    bybit: 'Bybit accounts L/S', okx: 'OKX accounts L/S', oi: 'Binance OI BTC',
  }).flatMap(([key, label]) =>
    (key === 'oi' ? [30] : [30, 90]).map(days => [key + days, [
      label + ' ' + days + 'D daily',
      c => positioning(c, key, days),
    ]]))),
  vpin: ['VPIN / Binance Futures', vpin],
  whales: ['Executed whale trades / Binance Futures ≥100k USD captured 1h', whales],
  nodesFutures: ['Futures volume nodes [price,buy USD,sell USD]', c => nodes(c.futuresStream)],
  nodesSpot: ['Spot volume nodes [price,buy USD,sell USD]', c => nodes(c.spotStream)],
  flow24: ['Capital Flow 24H / Binance delta USD', c => flow(c, '24H', 24)],
  flow7: ['Capital Flow 7D / Binance delta USD', c => flow(c, '7D', 42)],
  flow30: ['Capital Flow 30D / Binance delta USD', c => flow(c, '30D', 30)],
  correlation30: ['Correlation 30D [r,n]', c => correlations(c, 30)],
  correlation90: ['Correlation 90D [r,n]', c => correlations(c, 90)],
  dat: ['DAT mNAV / treasury proxy', c => list(c.sources.treasury).filter(t => t.valuation)
    .map(t => ({ ticker: t.ticker, asset: t.asset, ...pick(t.valuation, 'ratio treasuryUsd units unitsPerShare fetchedAt isStale') }))],
  macro: ['Macro Valuator + PnL Matrix', c => pick(c.sources.macro,
    'timeframe time isClosed price fairValue bandLower bandUpper valZLong valZShort valZone valScore versusFairValue valBarsInZone pnlZone pnlScore pnlBarsInZone weightedAverage percentile roiMin roiMax underwater composite convictionScore divergence athDrawdownPct')],
  funds: ['ETF holdings BTC by fund', c => list(c.etfHoldings?.funds).map(f => pick(f, 'name holdings marketShare'))],
  etfTrend: ['ETF net flows USD millions / completed sessions', c => [30, 90].flatMap(target => {
    const rows = list(c.completedEtf).slice(-target);
    return rows.length ? [{ target, count: rows.length, from: rows[0].date, to: rows.at(-1).date,
      netM: rows.reduce((sum, row) => sum + row.numericFlow, 0) }] : [];
  })],
  aum: ['ETF AUM reconstructed / completed rows only / price estimates possible', aum],
  btcOptions: ['Deribit BTC model / [strike,net GEX]', c => options(c.optionsAnalysis)],
  ethOptions: ['Deribit ETH model / rotation only / [strike,net GEX]', c => options(c.sources.ethOptions)],
};

export function formatMarketEvidence(context) {
  const rows = [];
  const missing = [];
  const flags = [];
  for (const [key, [label, read]] of Object.entries(evidence)) {
    let value;
    try { value = read(context); } catch {
      flags.push(key + ' invalid input');
      value = null;
    }
    const absent = value == null || (typeof value === 'number' && !num(value)) || (Array.isArray(value) && !value.length);
    if (absent) missing.push(key);
    if (value?.isStale || value?.stale || (Array.isArray(value) && value.some(row => row?.isStale || row?.stale))) flags.push(key + ' stale');
    if (value?.partial) flags.push(key + ' partial');
    if (key === 'vpin' && value?.value == null && !absent) flags.push('VPIN unavailable');
    const text = absent ? 'N/A' : JSON.stringify(value, (_, v) =>
      num(v) && !Number.isInteger(v) ? Number(v.toPrecision(7)) : v);
    rows.push('- ' + label + ': ' + text);
  }
  return [
    '## 7.1. DASHBOARD EVIDENCE / BTC',
    'Supplemental sections returned: ' + (rows.length - missing.length) + '/' + rows.length +
      ' (partial results included). Null/N/A = unavailable. Epoch ms unless stated. ' + flags.join(', '),
    ...rows,
  ].join('\n');
}
