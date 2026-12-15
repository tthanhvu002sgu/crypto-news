export const DEFAULT_MODULE_WIDTHS = {
  dash_macro: 'full',
  dash_stablecoin_supply: 'full',
  dash_correlation_matrix: 'full',
  dash_options_regime: 'full',
  dash_etf_holdings: 'half',
  dash_etf_flows: 'half',
  dash_cme_cot: 'full',
  dash_dat_mnav: 'full',
  dash_btc_supply: 'full',
  dash_macro_valuator: 'full',
  hft_leverage_stress: 'full',
  dash_adl_stress: 'half',
  dash_oi_baseline_90d: 'half',
  hft_capital_flow: 'full',
  hft_cvd: 'full',
  hft_vpin: 'full',
  hft_spot_pressure: 'full',
  dash_ls_chart: 'half',
  dash_oi_chart: 'half',
  hft_whale_walls: 'full',
  hft_orderbook: 'full',
  hft_multi_funding: 'full',
  hft_liquidations: 'full',
};

export function isModuleWidth(moduleId, width) {
  return Object.hasOwn(DEFAULT_MODULE_WIDTHS, moduleId) && (width === 'half' || width === 'full');
}

export function sanitizeModuleWidths(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
  return Object.fromEntries(Object.entries(saved).filter(([id, width]) => isModuleWidth(id, width)));
}
