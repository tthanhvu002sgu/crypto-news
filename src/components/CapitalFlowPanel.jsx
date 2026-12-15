import { useEffect, useMemo, useRef, useState } from 'react';
import ModuleMenu from './ModuleMenu';
import DataOriginBadge from './DataOriginBadge';
import { classifyCapitalFlow } from '../services/capitalFlowEngine';
import { getBTCFuturesKlines, getOIHistory } from '../services/api';
import { buildCapitalFlowInputs } from '../services/capitalFlowInputs';

const finite = (value) => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const signedPct = (value, digits = 2) => {
  const parsed = finite(value);
  return parsed == null ? '---' : `${parsed > 0 ? '+' : ''}${parsed.toFixed(digits)}%`;
};

const compactUsd = (value) => {
  const parsed = finite(value);
  if (parsed == null) return '---';
  const sign = parsed > 0 ? '+' : parsed < 0 ? '-' : '';
  const absolute = Math.abs(parsed);
  if (absolute >= 1e9) return `${sign}$${(absolute / 1e9).toFixed(2)}B`;
  if (absolute >= 1e6) return `${sign}$${(absolute / 1e6).toFixed(2)}M`;
  if (absolute >= 1e3) return `${sign}$${(absolute / 1e3).toFixed(1)}K`;
  return `${sign}$${absolute.toFixed(0)}`;
};

const toneLabel = {
  bullish: 'flow-in',
  bearish: 'flow-out',
  constructive: 'flow-rotation',
  warning: 'flow-warning',
  neutral: 'flow-neutral',
};

const HORIZON_CONFIG = {
  '24h': { label: '24H', expectedOiPoints: 24 },
  '7d': { label: '7D', period: '4h', limit: 42, expectedOiPoints: 42 },
  '30d': { label: '30D', period: '1d', limit: 30, expectedOiPoints: 30 },
};

const HORIZON_CACHE_TTL_MS = 5 * 60 * 1000;

export default function CapitalFlowPanel({
  priceChangePct,
  cvdHistory24h,
  cvdHistory7d,
  cvdHistory30d,
  futuresStream,
  cvdHistory24hSpot,
  cvdHistory7dSpot,
  cvdHistory30dSpot,
  spotStream,
  oiHistory,
  openInterest,
  fundingRate,
  basisPct,
}) {
  const [timeframe, setTimeframe] = useState('24h');
  const [horizonExtras, setHorizonExtras] = useState({});
  const horizonExtrasRef = useRef(horizonExtras);
  useEffect(() => { horizonExtrasRef.current = horizonExtras; }, [horizonExtras]);

  useEffect(() => {
    if (timeframe === '24h') return;
    const cached = horizonExtrasRef.current[timeframe];
    if (cached?.loaded && (Date.now() - (cached.fetchedAt ?? 0)) < HORIZON_CACHE_TTL_MS) return;

    let cancelled = false;
    const cfg = HORIZON_CONFIG[timeframe];
    Promise.all([
      getOIHistory('BTCUSDT', cfg.period, cfg.limit).catch(() => []),
      getBTCFuturesKlines('BTCUSDT', cfg.period, cfg.limit).catch(() => []),
    ]).then(([oiList, klines]) => {
      if (cancelled) return;
      const validOiList = Array.isArray(oiList) ? oiList : [];
      const firstOpen = finite(klines?.[0]?.open);
      const lastClose = finite(klines?.at(-1)?.close);
      const computedPricePct = firstOpen > 0 && lastClose > 0
        ? ((lastClose - firstOpen) / firstOpen) * 100
        : null;
      const isComplete = validOiList.length > 0 && computedPricePct != null;
      setHorizonExtras((prev) => ({
        ...prev,
        [timeframe]: {
          oiHistory: validOiList,
          priceChangePct: computedPricePct,
          loaded: isComplete,
          fetchedAt: isComplete ? Date.now() : 0,
        },
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [timeframe]);

  const activeCvdHistory = timeframe === '7d'
    ? cvdHistory7d
    : timeframe === '30d'
      ? cvdHistory30d
      : cvdHistory24h;
  const activeCvdHistorySpot = timeframe === '7d'
    ? cvdHistory7dSpot
    : timeframe === '30d'
      ? cvdHistory30dSpot
      : cvdHistory24hSpot;
  const activeOiHistory = timeframe === '24h'
    ? oiHistory
    : horizonExtras[timeframe]?.oiHistory;
  const activePriceChangePct = timeframe === '24h'
    ? priceChangePct
    : horizonExtras[timeframe]?.priceChangePct;
  const horizonLabel = HORIZON_CONFIG[timeframe].label;

  const inputs = useMemo(() => buildCapitalFlowInputs({
    cvdHistory: activeCvdHistory,
    futuresStream,
    cvdHistorySpot: activeCvdHistorySpot,
    spotStream,
    oiHistory: activeOiHistory,
    openInterest,
    allowStreamFallback: timeframe === '24h',
    expectedOiPoints: HORIZON_CONFIG[timeframe].expectedOiPoints,
  }), [activeCvdHistory, futuresStream, activeCvdHistorySpot, spotStream, activeOiHistory, openInterest, timeframe]);
  const verdict = useMemo(() => classifyCapitalFlow({
    priceChangePct: activePriceChangePct,
    cvdRatioPct: inputs.cvdRatioPct,
    oiChangePct: inputs.oiChangePct,
    fundingRate,
    basisPct,
    coveragePct: inputs.coveragePct,
    spotCvdRatioPct: inputs.spotCvdRatioPct,
    spotNetDelta: inputs.spotNetDelta,
    horizon: horizonLabel,
  }), [
    activePriceChangePct,
    inputs.cvdRatioPct,
    inputs.oiChangePct,
    inputs.coveragePct,
    fundingRate,
    basisPct,
    inputs.spotCvdRatioPct,
    inputs.spotNetDelta,
    horizonLabel,
  ]);

  const showAlertSpot = verdict.spotAlignment?.state === 'SPOT_DIVERGENCE';
  const showAlertCrowding = verdict.crowding?.state === 'CROWDED_LONGS' || verdict.crowding?.state === 'CROWDED_SHORTS';
  const showAlertQuality = verdict.quality?.level === 'INSUFFICIENT' || verdict.quality?.level === 'DEGRADED';

  const oiTooltip = [
    inputs.oiChangePct != null ? `ΔOI ${horizonLabel}: ${signedPct(inputs.oiChangePct)}` : null,
    openInterest ? `OI: ${(Number(openInterest) / 1000).toFixed(1)}K BTC` : null,
    fundingRate != null ? `Funding: ${(Number(fundingRate) * 100).toFixed(4)}%` : null,
    basisPct != null ? `Basis: ${signedPct(basisPct, 2)}` : null,
  ].filter(Boolean).join(' | ');

  return (
    <section
      className={`hft-panel glass-panel capital-flow-panel ${toneLabel[verdict.tone] || 'flow-neutral'}`}
      aria-label={`Market Flow Regime ${horizonLabel}`}
    >
      <div className="capital-flow-bar">
        {/* Left: Identity, Regime & Dynamic Alerts */}
        <div className="capital-flow-identity">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span className="capital-flow-kicker font-mono">FLOW REGIME</span>
            <div className="capital-flow-tf-switch font-mono" role="group" aria-label="Khung thời gian Flow Regime">
              {Object.entries(HORIZON_CONFIG).map(([key, cfg]) => (
                <button
                  key={key}
                  type="button"
                  className={`capital-flow-tf-btn ${timeframe === key ? 'active' : ''}`}
                  onClick={() => setTimeframe(key)}
                >
                  {cfg.label}
                </button>
              ))}
            </div>
            <DataOriginBadge
              origin={inputs.hasHistory ? 'history' : 'session'}
              label={inputs.hasHistory ? `LỊCH SỬ ${horizonLabel}` : 'MỞ TAB (FALLBACK)'}
              title={inputs.hasHistory
                ? `Tính từ chuỗi dữ liệu ${horizonLabel} lịch sử của Binance (CVD Futures/Spot & OI History).`
                : 'Đang fallback sang stream từ lúc mở tab do chưa tải xong lịch sử 24H.'}
              compact
            />
          </div>
          <div className="capital-flow-status-group">
            <span
              className={`capital-flow-state-badge font-mono tone-${verdict.tone || 'neutral'}`}
              title={verdict.actionBadge ? `${verdict.actionBadge} — ${verdict.detail}` : verdict.detail}
            >
              {verdict.label}
            </span>
            {(showAlertSpot || showAlertCrowding || showAlertQuality) && (
              <div className="capital-flow-alerts font-mono">
                {showAlertSpot && (
                  <span className={`capital-flow-alert-pill tone-${verdict.spotAlignment.tone}`} title={verdict.spotAlignment.detail}>
                    {verdict.spotAlignment.label}
                  </span>
                )}
                {showAlertCrowding && (
                  <span className={`capital-flow-alert-pill tone-${verdict.crowding.tone}`} title={verdict.crowding.detail}>
                    {verdict.crowding.label}
                  </span>
                )}
                {showAlertQuality && (
                  <span className="capital-flow-alert-pill tone-warning" title={verdict.quality.detail}>
                    {verdict.quality.label}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center/Right: Core 4 Metrics Strip */}
        <div className="capital-flow-metrics-strip font-mono">
          <div className="capital-flow-metric-item">
            <span className="metric-label">GIÁ</span>
            <div className="metric-val-group">
              <span className={`metric-val ${(activePriceChangePct || 0) >= 0 ? 'text-emerald' : 'text-rose'}`}>
                {signedPct(activePriceChangePct)}
              </span>
            </div>
          </div>

          <div className="capital-flow-metric-item">
            <span className="metric-label">FUT CVD</span>
            <div className="metric-val-group">
              <span className={`metric-val ${(inputs.netDelta || 0) >= 0 ? 'text-emerald' : 'text-rose'}`}>
                {compactUsd(inputs.netDelta)}
              </span>
              <span className="metric-sub-pct text-slate-400">
                {signedPct(inputs.cvdRatioPct)} vol
              </span>
            </div>
          </div>

          <div className="capital-flow-metric-item">
            <span className="metric-label">SPOT CVD</span>
            <div className="metric-val-group">
              <span className={`metric-val ${(inputs.spotNetDelta || 0) >= 0 ? 'text-emerald' : 'text-rose'}`}>
                {compactUsd(inputs.spotNetDelta)}
              </span>
              <span className="metric-sub-pct text-slate-400">
                {signedPct(inputs.spotCvdRatioPct)} vol
              </span>
            </div>
          </div>

          <div className="capital-flow-metric-item" title={oiTooltip}>
            <span className="metric-label">OPEN INTEREST</span>
            <div className="metric-val-group">
              <span className={`metric-val ${(inputs.oiChangePct || 0) >= 0 ? 'text-emerald' : 'text-rose'}`}>
                {signedPct(inputs.oiChangePct)}
              </span>
              {openInterest && (
                <span className="metric-sub-pct text-slate-400">
                  ({(Number(openInterest) / 1000).toFixed(1)}K BTC)
                </span>
              )}
            </div>
          </div>

          <div
            className="capital-flow-metric-item"
            title={inputs.spotVolumeRatio?.spotSharePct != null
              ? `${inputs.spotVolumeRatio.label} | Spot Vol: ${compactUsd(inputs.spotVolumeRatio.spotQuoteVol).replace('+', '')} vs Fut Vol: ${compactUsd(inputs.spotVolumeRatio.futuresQuoteVol).replace('+', '')}`
              : 'Đang chờ dữ liệu Volume Spot vs Futures 24H'}
          >
            <span className="metric-label">SPOT / FUT VOL</span>
            <div className="metric-val-group">
              <span className={`metric-val ${
                inputs.spotVolumeRatio?.tone === 'bullish'
                  ? 'text-emerald'
                  : inputs.spotVolumeRatio?.tone === 'warning'
                    ? 'text-amber'
                    : 'text-slate-200'
              }`}>
                {inputs.spotVolumeRatio?.spotSharePct != null
                  ? `${inputs.spotVolumeRatio.spotSharePct.toFixed(1)}%`
                  : '---'}
              </span>
              {inputs.spotVolumeRatio?.spotToFuturesRatio != null && (
                <span className="metric-sub-pct text-slate-400">
                  ({inputs.spotVolumeRatio.spotToFuturesRatio.toFixed(2)}x)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Far Right: Actions Menu */}
        <div className="capital-flow-actions">
          <ModuleMenu moduleId="hft_capital_flow" />
        </div>
      </div>
    </section>
  );
}

