import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { calculateBtcTrendRegime } from './btcTrendRegime.js';
import { parseAst } from 'vite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODULES_CONFIG } from '../config/modulesConfig.js';
import { evidence, formatMarketEvidence } from './aiMarketEvidence.js';
import { getSystemPrompt } from './aiPrompts.js';
import { analyzeMultiExchangeFunding, parseBinanceFunding, parseOkxFunding, parseBitgetFunding } from './fundingBasisEngine.js';
import { buildReportBlueprint, formatBlueprintForPrompt } from './reportBlueprintEngine.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const summary = read('../components/SummaryTab.jsx');
const prompt = summary.slice(summary.indexOf('const promptData ='), summary.indexOf('const systemPrompt = getSystemPrompt'));
const core = {
  price: 'BTC spot:', macroCore: 'US Net Liquidity:', fundingRate: 'Current Funding Rate:',
  onchain: 'BTC MVRV:', stable: 'Combined USDT + USDC', cot: 'CME COT Futures Only',
  walls: 'Largest Displayed Bid Walls', book: 'Aggregated OBI:', liq: 'Largest recent liquidation events',
  cvd: 'CVD VENUE COMPARISON',
};
// Values are real formatter IDs or mandatory core template markers.
// A new dashboard module or tooltip must name its prompt destination.
const modules = {
  sidebar_derivatives: 'fundingRate perp rotation', sidebar_macro: 'macroCore', sidebar_onchain: 'onchain ssr blockTime eth',
  dash_dat_mnav: 'dat', dash_signal_scoreboard: 'scoreboard', dash_macro: 'macroCore', dash_stablecoin_supply: 'supply',
  dash_etf_holdings: 'funds', dash_etf_flows: 'aum etfTrend', dash_cme_cot: 'cot carry',
  dash_btc_supply: 'onchain', dash_macro_valuator: 'macro backtest', dash_btc_chart: 'price', dash_options_regime: 'btcOptions ethOptions',
  dash_correlation_matrix: 'correlation30 correlation90', hft_leverage_stress: 'leverage fragility',
  dash_adl_stress: 'adl', dash_oi_baseline_90d: 'baseline', hft_multi_funding: 'funding',
  hft_spot_pressure: 'premium', hft_capital_flow: 'flow24 flow7 flow30', hft_cvd: 'cvd nodesSpot nodesFutures',
  hft_vpin: 'vpin', dash_ls_chart: 'intradayLs accounts30 accounts90 positions30 positions90 bybit30 bybit90 okx30 okx90',
  dash_oi_chart: 'oi30', hft_whale_walls: 'walls', hft_target_liq: 'walls', hft_orderbook: 'book',
  hft_obi: 'book', hft_liquidations: 'liq', hft_whale_trades: 'whales',
};
const metrics = {
  price: 'btcPrice btcDom totalMcap volume24h range24h', fundingRate: 'funding', oi30: 'oi', accounts30: 'lsRatio',
  stable: 'stablecoin', onchain: 'hashRate difficulty txCount activeAddr productionCost mvrv btcNupl btcSupplyProfit',
  blockTime: 'blockTime', eth: 'ethMvrv ethNupl ethSupplyProfit', ssr: 'ssr', cvd: 'cvd', walls: 'whaleWalls', book: 'obi',
  leverage: 'leverageStress oiPercentile30d oiDrawdown30d oiWeightedFunding oiToSpot',
  fragility: 'marketFragility depthBand2Pct oiToDepth forcedFlow15m', adl: 'adlStress', baseline: 'oiBaseline90d',
  carry: 'cryptoCarry', supply: 'stablecoinSupplyDelta', dat: 'datMnav', vpin: 'vpinToxicity',
  premium: 'coinbasePremium', flow24: 'spotVolumeRatio',
  macroCore: 'fng dxy fedRate cpi unrate tenYearYield sp500 vix m2Supply highYield qqq netLiquidity',
};
const words = obj => Object.values(obj).flatMap(value => value.split(' '));
const fields = (file, start) => {
  const block = read(file).split(start)[1].split('\n};')[0];
  const obj = parseAst('({' + block + '\n})').body[0].expression;
  return obj.properties.map(prop => prop.key.name ?? prop.key.value);
};

test('new modules and chart metrics require explicit AI coverage or a documented exclusion', () => {
  const navigation = 'tab_overview tab_orderflow tab_ailab tab_summary tab_system tab_glossary tab_terminal'.split(' ');
  // Altcoin scanner needs a user-selected asset. econCycle is retired metadata.
  const excluded = [...navigation, 'scanner_supply_overhang'];
  assert.deepEqual(Object.keys(MODULES_CONFIG).filter(id => !excluded.includes(id)).sort(), Object.keys(modules).sort());
  const tooltips = fields('../components/Tooltip.jsx', 'export const METRIC_METADATA = {');
  assert.deepEqual(tooltips.filter(k => !['econCycle', 'supplyOverhang'].includes(k)).sort(), words(metrics).sort());
  for (const id of [...words(modules), ...Object.keys(metrics)]) {
    assert.ok(Object.hasOwn(evidence, id) || Object.hasOwn(core, id), 'No prompt destination for ' + id);
  }
  for (const label of Object.values(core)) assert.ok(prompt.includes(label), 'Missing core prompt field ' + label);
  for (const key of Object.keys(evidence)) assert.ok(words(modules).includes(key), key);
});

test('full, short, forensics and Markdown share one input across locales and biases', () => {
  assert.ok(prompt.includes('${marketEvidence}'));
  assert.ok(summary.includes('const marketEvidence = formatMarketEvidence('));
  assert.ok(summary.includes('userPrompt: promptData'));
  assert.ok(summary.includes('parts: [{ text: promptData }]'));
  assert.ok(summary.includes('const { promptData, systemPrompt } = await preparePromptAndData()'));
  assert.ok(!prompt.includes('rebased at the start'));
  for (const style of ['compact', 'professional', 'forensics']) {
    for (const lang of ['vi', 'en']) for (const bias of ['none', 'long', 'short']) {
      const system = getSystemPrompt(style, lang, bias);
      for (const term of ['7.1 DASHBOARD EVIDENCE', 'SSR', 'VPIN', 'Crypto Carry', 'ADL', 'windowNetDelta', '[BTC MINING]', 'Hashrate (EH/s)', 'Difficulty (T)']) {
        assert.ok(system.includes(term), [style, lang, bias, term].join(' '));
      }
      assert.match(system, /NUPL = 1 − 1\/MVRV/);
      assert.match(system, lang === 'vi' ? /BGeometrics, không được tính từ MVRV/ : /BGeometrics and are not derived from MVRV/);
      assert.match(system, lang === 'vi' ? /điểm phần trăm \(pp\)/ : /percentage points \(pp\)/);
      assert.match(system, lang === 'vi' ? /lỗ ròng chưa thực hiện/ : /net unrealized loss/);
      assert.doesNotMatch(system, /Tỷ lệ nguồn cung có lãi \(bắt buộc lưu ý tính phụ thuộc/);
      if (style === 'compact') {
        assert.match(system, /2–3/);
        const title = lang === 'vi' ? '**Chỉ số đáng chú ý**' : '**Notable indicators**';
        const section = system.split('## 1. ⚡')[1].split('## 2. 🎯')[0];
        assert.ok(section.includes(title + '\n  - **['));
        assert.match(system, /Chưa có tín hiệu nổi bật|No standout signals/);
      }
    }
  }
});

test('basis distinguishes missing quotes from actual zero', () => {
  const aggregate = (...venues) => analyzeMultiExchangeFunding(venues).avgBasisPct;
  const valid = { lastFundingRate: '0', markPrice: '100', indexPrice: '100' };
  assert.equal(aggregate(), null);
  assert.equal(aggregate(parseBinanceFunding(null)), null);
  assert.equal(aggregate(parseBinanceFunding({ ...valid, markPrice: null })), null);
  assert.equal(aggregate(parseOkxFunding({ fundingRate: '0' }, { last: '100' }, null)), null);
  assert.equal(aggregate(parseBitgetFunding({ data: [{ symbol: 'BTCUSDT', fundingRate: '0', markPrice: '100' }] })), null);
  assert.equal(aggregate(parseBinanceFunding(valid)), 0);
  assert.equal(aggregate(parseBinanceFunding({ ...valid, markPrice: '102' }), parseBinanceFunding(null)), 2);
});

const day = 86400000;
const now = Date.UTC(2026, 11, 15);
const points = Array.from({ length: 90 }, (_, i) => ({ timestamp: now - (89 - i) * day, value: 1 + i / 100 }));
const series = points.map(({ timestamp, value }) => ({ date: new Date(timestamp).toISOString().slice(0,10), close: value }));
const cvd = { points: [{ time: now, buyVol: 90, sellVol: 40 }], windowNetDelta: 50 };
const oiHistory = [{ timestamp: now - day, sumOpenInterest: 100 }, { timestamp: now, sumOpenInterest: 110 }];
const options = { gexFlipPrice: 123, gexByStrike: [{ strike: 999, netGex: -37 }] };
const context = {
  now, price: 50000, perp: { price: 50001 }, apiKey: 'NEVER_EXPORT',
  data: { onChain: { minutesBetweenBlocks: 8 }, ethOnChainMetrics: { mvrv: 1.2 }, ethTicker: { price: 2000 },
    ssrMa: { stablecoinTotal: 98700000000, ma200: 9, stdDev200: 2 }, btc: { change: 3 }, oiHistory,
    btcDailyKlinesAll: points.map(({ timestamp }, i) => ({ time: new Date(timestamp).toISOString(), open: 99+i, high: 104+i,
      low: 97+i, close: 100+i, volume: 100 * 1.2 ** i, quoteVolume: 1000, takerBuyQuoteVolume: 800 })) },
  sources: {
    supply: { supplyUsd: 45, windows: [{ days: 30, deltaPct: 0 }, { days: 90, deltaPct: -8 }], history: ['NEVER_EXPORT'] },
    carry: { status: 'BASIS_UNWIND_RISK', carrySpreadPp: -1.2 }, adl: { status: 'ADL_STRESS' },
    baseline: { percentile: 88 }, leverage: { risk: 'HEATED', venues: [] }, depth: { books: {}, oiHistory: {} },
    accounts: { points: points.slice(-30) }, positions: { points: points.slice(-30) },
    archive: points.slice(0,60).map(p => ({ timestamp: p.timestamp, accounts: p.value, positions: p.value })),
    bybit24: { points }, okx24: { points }, top24: { points },
    bybit: { points }, okx: { points }, oi: { points }, oi7: oiHistory, oi30: oiHistory,
    correlations: { BTC: series, ETH: series }, treasury: [{ ticker: 'MSTR', valuation: { ratio: 1.1 } }],
    macro: { valScore: 3, pnlScore: 1 }, ethOptions: options,
  },
  optionsAnalysis: options, cvds: { '24H': [cvd, cvd], '7D': [cvd, cvd], '30D': [cvd, cvd] },
  coinbase: { history24h: [{ time: now, premiumPct: -0.2, premiumUsd: -100 }] },
  multiFunding: analyzeMultiExchangeFunding([parseBinanceFunding({ lastFundingRate: 0, markPrice: 100, indexPrice: 100 })]),
  futuresStatus: 'connected', reading: { value: 0.81, timestamp: now }, whaleTrades: [{ usdtVol: 102000, side: 'BUY', timestamp: now }],
  futuresStream: { volNodes: [{ price: 12, buy: 22, sell: 15 }] }, spotStream: { volNodes: [{ price: 13, buy: 9, sell: 7 }] },
  etfHoldings: { funds: [{ name: 'IBIT', holdings: 456 }] }, completedAum: [{ aum: 15 }, { aum: 16 }],
  completedEtf: [{ date: '2026-12-12', numericFlow: -2 }],
};

test('every registered reader returns evidence on populated input, with bounded paths and no raw state', () => {
  const text = formatMarketEvidence(context);
  assert.doesNotMatch(text, /invalid input|NEVER_EXPORT|undefined|NaN|Infinity/);
  for (const [key, [label, reader]] of Object.entries(evidence)) {
    const value = reader(context);
    assert.ok(value != null && (!Array.isArray(value) || value.length), key);
    assert.ok(text.includes('- ' + label + ': '), key);
  }
  assert.match(text, /"zScore":0.5/);
  assert.match(text, /"daysObserved":90/);
  assert.match(text, /"deltaPct":0/);
  assert.match(text, /"spotNetDelta":50/);
  assert.match(text, /"BTC_ETH":\[1,/);
  assert.match(text, /"value":0.81/);
  assert.match(text, /"carrySpreadPp":-1.2/);
  assert.ok(text.length < 20000);
});

test('missing, stale, partial and synthetic inputs stay distinguishable', () => {
  const empty = { data: {}, sources: {}, cvds: { '24H': [], '7D': [], '30D': [] }, now };
  const text = formatMarketEvidence(empty);
  assert.doesNotMatch(text, /invalid input|NaN|Infinity|undefined/);
  assert.ok(text.includes('VPIN / Binance Futures: N/A'));
  assert.equal(evidence.vpin[1]({ ...context, now: now + 31000 }).value, null);
  assert.equal(evidence.vpin[1]({ ...context, futuresStatus: 'disconnected' }).value, null);
  assert.equal(evidence.positions90[1]({ ...context, sources: { positions: context.sources.positions } }).partial, true);
  assert.deepEqual(evidence.scoreboard[1]({ data: { btcDailyKlinesAll: points.map(p => ({ time: p.timestamp, close: 10 })) }, now }), []);
  assert.equal(evidence.ssr[1]({ data: { ssrMa: { stablecoinTotal: 100, ma200: 10, stdDev200: 0 } }, price: 1 }).zScore, null);
});

test('correlated risks enter the blueprint exactly once without changing pillar scores', () => {
  const base = { priceNow: 50000 };
  const withRisk = buildReportBlueprint({ ...base, riskContext: { adl: 'ADL_STRESS' } });
  assert.equal(withRisk.totalScore, buildReportBlueprint(base).totalScore);
  assert.equal(formatBlueprintForPrompt(withRisk).split('ADL_STRESS').length, 2);
});

// Run the actual nested React handler without mounting charts or calling live
// exchanges. First-party pure functions run normally, network and UI are stubs.
test('full and short reports read all dashboard inputs and preserve window deltas on source failures', async () => {
  const helpers = summary.slice(summary.indexOf('const toFiniteNumber ='), summary.indexOf('const FORENSICS_PILL_STYLE'));
  const handler = summary.slice(summary.indexOf('const preparePromptAndData'), summary.indexOf('const [isExporting,'));
  const candles = Array.from({ length: 24 }, (_, i) => ({
    time: now - (24 - i) * 3600000, open: 58000, high: 61000, low: 56000, close: 59000 + i,
    price: 59000, delta: 10, cvd: 999999, buyVol: 300, sellVol: 290,
  }));
  const history = { windowNetDelta: 240, points: candles };
  const missing = async () => null;
  const noop = () => {};
  const allFields = fields('../App.jsx', 'const INIT = {').filter(k => k !== 'logs');
  assert.ok(allFields.length > 30);
  for (const selectedStyle of ['compact', 'professional']) for (const selectedLang of ['vi', 'en']) {
    const unused = new Set(allFields);
    const data = new Proxy({
      ...context.data, onChain: { difficultyHistory: [
        { ts: 1700000000000, difficulty: 100e12 }, { ts: 1701000000000, difficulty: 105e12 },
      ] }, btc: { price: 59000, change: 1 }, klines: candles,
      cvdHistory24h: history, cvdHistory24hSpot: history, cvdHistory7d: history, cvdHistory7dSpot: history,
      cvdHistory30d: history, cvdHistory30dSpot: history,
    }, {
      get(target, key) { unused.delete(key); return target[key]; },
    });
    const stubs = {
      ...context, data, selectedStyle, selectedLang, selectedUserBias: 'none', apiKeys: {}, lastSync: now,
      buildReportBlueprint, formatBlueprintForPrompt, calculateBtcTrendRegime, formatMarketEvidence, getSystemPrompt,
      cvd: 31, spotCvd: 9, buyVolume: 40, sellVolume: 9, futuresVpin: { read: () => context.reading },
      loadAiMarketSources: async () => context.sources, getOrderBookDepth: missing, getWhaleWalls: missing,
      getBTCKlines: async () => candles, getHistoricalCVD: async () => { throw Error('offline'); },
      fetchFuturesFundingHistory: async () => [], fetchCached: missing, getMultiExchangeFunding: missing,
      getCoinbasePremium: missing, setReportChartData: noop, setReportCvdData: noop,
      fetchAndEnrichForensics: async () => ({}), formatForensicsPayloadForAi: () => '',
      etfHistory: [{ date: '2021-01-02', flow: 7 }, { date: '2099-10-01', flow: 99999999 }],
      liqStats1h: null, liqStats5m: null, liquidations: [], holdingsHistory: [],
      btcNupl: '-0.11 (-11.1% NUPL)', ethNupl: null, btcSupplyProfit: '39.36% BGeometrics', ethSupplyProfit: null,
    };
    const result = await runInNewContext(helpers + handler + '\npreparePromptAndData()', stubs);
    assert.deepEqual([...unused], [], 'New App fields need a prompt reader or a documented exclusion');
    assert.ok(!result.missingData.includes('BTC hashrate') && !result.missingData.includes('BTC difficulty'));
    assert.ok(result.missingData.includes('DXY'));
    assert.ok(result.promptData.includes('105.00T (+5.00%)'));
    assert.ok(result.promptData.includes('BTC Hashrate: N/A\n- BTC Difficulty: N/A\n'));
    assert.match(result.promptData, /BTC Supply in Profit: 39.36% BGeometrics/);
    assert.match(result.promptData, /BTC Supply in Profit\/Loss comes from BGeometrics, separately from MVRV/);
    assert.match(result.systemPrompt, /7.1 DASHBOARD EVIDENCE/);
    assert.match(result.promptData, /24h.*Futures Net CVD: \+240 USD/);
    assert.match(result.promptData, /premium vs index .*: N\/A/);
    assert.match(result.promptData, /"deltaPct":-8/);
    assert.doesNotMatch(result.promptData, /99999999|99,999,999|undefined|NaN|NEVER_EXPORT/);
    for (const [label] of Object.values(evidence)) assert.ok(result.promptData.includes('- ' + label + ': '), label);
  }
});

test('BTC network fallback preserves valid primary fields and converts H/s to EH/s', async t => {
  const { default: axios } = await import('axios');
  const { getBTCOnChain } = await import('./api.js');
  let primary = null;
  let backup = { currentHashrate: 987e18, currentDifficulty: 134e12 };
  t.mock.method(axios, 'get', async url => {
    if (url.includes('difficulty-adjustments')) return { data: [] };
    const data = url.includes('blockchain.info') ? primary : backup;
    if (!data) throw Error('offline');
    return { data };
  });
  const result = await getBTCOnChain();
  assert.equal(result.hashRate, '987.00');
  assert.equal(result.difficulty, '134.00');
  assert.equal(result.hashRateSource, 'mempool.space');
  primary = { hash_rate: 800e9 };
  assert.equal((await getBTCOnChain()).hashRate, '800.00');
  backup = null;
  assert.equal((await getBTCOnChain()).productionCost, null);
  primary = null;
  assert.equal(await getBTCOnChain(), null);
});
