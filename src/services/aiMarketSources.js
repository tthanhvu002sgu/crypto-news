import { getBTCMacroKlines, getMultiAssetCorrelationHistory, getOIHistory, getBTCFuturesKlines } from './api.js';
import { getStablecoinSupplyDelta } from './stablecoinSupply.js';
import { getCryptoCarry } from './cryptoCarryService.js';
import { getTreasuryRatios } from './valuationRiskService.js';
import {
  getLeverageStress, getMarketFragilityInputs, getMarketFragilityLiquidations,
  getBtcAdlStress, getBtcOiBaseline90d, getBinancePositioningHistory,
  getBybitLongShortHistory, getOkxLongShortHistory,
} from './leverageStressService.js';
import { MACRO_SOP_PRESET, applyLivePriceToMacroCandles, calculateMacroDashboard, normalizeMacroCandles } from './macroDashboardEngine.js';
import { fetchDeribitOptionChain } from './deribitOptionsService.js';
import { analyzeOptionsChain } from './optionsCalculations.js';
import { fetchCached } from '../utils/cache.js';

async function loadValuator(price) {
  let settings = MACRO_SOP_PRESET;
  try {
    settings = { ...settings, ...JSON.parse(localStorage.getItem('macro-dashboard-v3-settings')) };
  } catch { /* Storage disabled. Use the same default as MacroDashboardCard. */ }
  const rows = await getBTCMacroKlines('BTCUSDT', settings.timeframe, 10000);
  const candles = applyLivePriceToMacroCandles(normalizeMacroCandles(rows), price);
  const { current } = calculateMacroDashboard(candles, settings);
  return current && { ...current, timeframe: settings.timeframe };
}

async function loadEthOptions() {
  const chain = await fetchCached('deribit_options_eth_v2', () => fetchDeribitOptionChain('ETH'), 900_000);
  return chain?.instruments?.length
    ? analyzeOptionsChain(chain.instruments, chain.underlyingPrice, null, 'ETH') : null;
}

// The AI tab must work without mounting any dashboard panel. Only return named
// results, never request configs, errors, credentials or persisted user inputs.
export async function loadAiMarketSources(price, coinalyzeKey) {
  const leverage = getLeverageStress().catch(() => null);
  const tasks = {
    supply: getStablecoinSupplyDelta,
    carry: getCryptoCarry,
    treasury: getTreasuryRatios,
    leverage: () => leverage,
    depth: getMarketFragilityInputs,
    forced: () => getMarketFragilityLiquidations(coinalyzeKey),
    adl: getBtcAdlStress,
    baseline: async () => (await leverage) ? getBtcOiBaseline90d() : null,
    correlations: getMultiAssetCorrelationHistory,
    macro: () => loadValuator(price),
    ethOptions: loadEthOptions,
    top24: () => getBinancePositioningHistory('positions', '24H'),
    bybit24: () => getBybitLongShortHistory('24H'),
    okx24: () => getOkxLongShortHistory('24H'),
    accounts: () => getBinancePositioningHistory('accounts', '30D'),
    positions: () => getBinancePositioningHistory('positions', '30D'),
    oi: () => getBinancePositioningHistory('oi', '30D'),
    bybit: () => getBybitLongShortHistory('90D'),
    okx: () => getOkxLongShortHistory('90D'),
    archive: async () => (await import('./binancePositioningArchive.js')).getBinancePositioningArchive(),
    oi7: () => getOIHistory('BTCUSDT', '4h', 42),
    oi30: () => getOIHistory('BTCUSDT', '1d', 30),
    price7: () => getBTCFuturesKlines('BTCUSDT', '4h', 42),
    price30: () => getBTCFuturesKlines('BTCUSDT', '1d', 30),
  };
  const results = {};
  const queue = Object.entries(tasks);
  let expired = false;
  async function worker() {
    while (!expired && queue.length) {
      const [name, load] = queue.shift();
      try {
        results[name] = await load();
      } catch {
        results[name] = null;
      }
    }
  }
  let timer;
  await Promise.race([
    Promise.all(Array.from({ length: 6 }, worker)),
    new Promise(resolve => { timer = setTimeout(resolve, 15000); }),
  ]);
  expired = true;
  clearTimeout(timer);
  return { ...results };
}
