import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import ModuleMenu from './ModuleMenu';
import Tooltip, { METRIC_METADATA } from './Tooltip';
import DataOriginBadge from './DataOriginBadge';
import { getCoinbasePremium } from '../services/api';

const TONE_COLORS = {
  bullish: {
    bg: 'rgba(16, 185, 129, 0.14)',
    text: 'var(--color-emerald-400)',
    border: '1px solid rgba(16, 185, 129, 0.35)',
  },
  bearish: {
    bg: 'rgba(244, 63, 94, 0.14)',
    text: 'var(--color-rose-400)',
    border: '1px solid rgba(244, 63, 94, 0.35)',
  },
  constructive: {
    bg: 'rgba(56, 189, 248, 0.14)',
    text: '#38bdf8',
    border: '1px solid rgba(56, 189, 248, 0.35)',
  },
  warning: {
    bg: 'rgba(245, 158, 11, 0.14)',
    text: 'var(--color-amber-400)',
    border: '1px solid rgba(245, 158, 11, 0.35)',
  },
  neutral: {
    bg: 'rgba(148, 163, 184, 0.12)',
    text: 'var(--text-slate-300)',
    border: '1px solid rgba(148, 163, 184, 0.25)',
  },
};

function fmtSignedUsd(val, digits = 0) {
  if (val == null || !Number.isFinite(val)) return '---';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(digits)}`;
}

function fmtSignedPct(val, digits = 3) {
  if (val == null || !Number.isFinite(val)) return '---';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(digits)}%`;
}

function fmtPrice(val) {
  if (val == null || !Number.isFinite(val)) return '---';
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}

export default function SpotPressurePanel({ moduleId = 'hft_spot_pressure', symbol = 'BTCUSDT' }) {
  const [premium, setPremium] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const requestGenRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestGenRef.current += 1;
    };
  }, []);

  const fetchAndApply = useCallback(async (force = false) => {
    const gen = ++requestGenRef.current;
    try {
      const result = await getCoinbasePremium(symbol, force);
      if (!mountedRef.current || gen !== requestGenRef.current) return;
      if (result) setPremium(result);
      setLastUpdated(Date.now());
    } catch (e) {
      console.error('[SpotPressurePanel] fetch error:', e);
    } finally {
      if (mountedRef.current && gen === requestGenRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [symbol]);

  const handleManualSync = useCallback(() => {
    setRefreshing(true);
    fetchAndApply(true);
  }, [fetchAndApply]);

  useEffect(() => {
    requestGenRef.current += 1;
    const initTimer = setTimeout(() => fetchAndApply(false), 0);
    const interval = setInterval(() => fetchAndApply(true), 15000);
    return () => {
      requestGenRef.current += 1;
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [fetchAndApply]);

  const premTone = TONE_COLORS[premium?.tone || 'neutral'] || TONE_COLORS.neutral;

  const maxAbsHistPct = useMemo(() => {
    const pts = premium?.history24h || [];
    if (!pts.length) return 0.1;
    return Math.max(0.03, ...pts.map((p) => Math.abs(p.premiumPct || 0)));
  }, [premium]);

  return (
    <div className="hft-panel glass-panel" style={{ gridColumn: '1 / -1' }}>
      <div className="hft-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <h3 className="hft-panel-title font-mono">
            <span className="hft-icon">🇺🇸</span> SPOT BUYING PRESSURE — COINBASE PREMIUM
          </h3>
          {premium?.regime && premium.regime !== 'UNAVAILABLE' && (
            <span
              className="font-mono"
              style={{
                fontSize: '0.6rem',
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: '4px',
                background: premTone.bg,
                color: premTone.text,
                border: premTone.border,
              }}
            >
              CB: {premium.label}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {lastUpdated && (
            <span className="font-mono text-slate-500" style={{ fontSize: '0.58rem' }}>
              {new Date(lastUpdated).toLocaleTimeString('vi-VN')}
            </span>
          )}
          <button
            type="button"
            onClick={handleManualSync}
            disabled={loading || refreshing}
            className="font-mono text-slate-400 hover:text-slate-200"
            style={{
              background: 'var(--bg-slate-900)',
              border: '1px solid var(--border-panel)',
              borderRadius: '4px',
              padding: '4px 8px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              cursor: 'pointer',
              fontSize: '0.62rem',
            }}
            title="Cập nhật Coinbase Premium"
          >
            <RefreshCw size={11} className={refreshing ? 'spin-animation' : ''} />
            <span>Sync</span>
          </button>
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      <div className="spot-pressure-grid">
        <div className="spot-pressure-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <Tooltip content={METRIC_METADATA.coinbasePremium}>
                <span className="font-mono text-slate-300" style={{ fontSize: '0.64rem', fontWeight: 700, cursor: 'help', borderBottom: '1px dashed var(--text-slate-500)' }}>
                  COINBASE PREMIUM INDEX
                </span>
              </Tooltip>
              <DataOriginBadge
                origin="history"
                label="LỊCH SỬ 24H"
                title="Tải sẵn nến 1H trong 24 giờ gần nhất từ Coinbase & Binance API."
                compact
              />
            </div>
            <span className="font-mono text-slate-500" style={{ fontSize: '0.55rem' }}>
              BTC-USD vs BTCUSDT
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div className="font-mono" style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span
                style={{
                  fontSize: '1.35rem',
                  fontWeight: 700,
                  color: (premium?.premiumPct ?? 0) > 0
                    ? 'var(--color-emerald-400)'
                    : (premium?.premiumPct ?? 0) < 0
                      ? 'var(--color-rose-400)'
                      : 'var(--text-slate-300)',
                }}
              >
                {fmtSignedUsd(premium?.premiumUsd, 2)}
              </span>
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: (premium?.premiumPct ?? 0) > 0
                    ? 'var(--color-emerald-400)'
                    : (premium?.premiumPct ?? 0) < 0
                      ? 'var(--color-rose-400)'
                      : 'var(--text-slate-400)',
                }}
              >
                ({fmtSignedPct(premium?.premiumPct, 3)})
              </span>
            </div>

            {premium?.avgPremiumPct24h != null && (
              <span className="font-mono text-slate-400" style={{ fontSize: '0.56rem' }}>
                24H Avg: <strong className={premium.avgPremiumPct24h >= 0 ? 'text-emerald' : 'text-rose'}>
                  {fmtSignedUsd(premium.avgPremiumUsd24h, 1)} ({fmtSignedPct(premium.avgPremiumPct24h, 3)})
                </strong>
              </span>
            )}
          </div>

          {/* Spot Prices Comparison */}
          <div
            className="font-mono"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '6px',
              background: 'var(--bg-slate-900)',
              border: '1px solid var(--border-panel)',
              borderRadius: '4px',
              padding: '8px',
              fontSize: '0.58rem',
            }}
          >
            <div>
              <div className="text-slate-500" style={{ fontSize: '0.5rem' }}>COINBASE SPOT</div>
              <div className="text-slate-200" style={{ fontWeight: 700 }}>{fmtPrice(premium?.coinbasePrice)}</div>
            </div>
            <div>
              <div className="text-slate-500" style={{ fontSize: '0.5rem' }}>BINANCE SPOT</div>
              <div className="text-slate-200" style={{ fontWeight: 700 }}>{fmtPrice(premium?.binanceSpotPrice)}</div>
            </div>
            <div>
              <div className="text-slate-500" style={{ fontSize: '0.5rem' }}>CB vs BN FUT</div>
              <div className={(premium?.cbVsFuturesPct ?? 0) >= 0 ? 'text-emerald' : 'text-rose'} style={{ fontWeight: 700 }}>
                {fmtSignedPct(premium?.cbVsFuturesPct, 3)}
              </div>
            </div>
          </div>

          {/* 24H Hourly Sparkline Bars */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }} className="font-mono">
              <span className="text-slate-500" style={{ fontSize: '0.5rem' }}>24H HOURLY PREMIUM TREND</span>
              <span className="text-slate-500" style={{ fontSize: '0.5rem' }}>{premium?.history24h?.length || 0}h</span>
            </div>
            <div className="cb-premium-bars" title="Biểu đồ Coinbase Premium theo từng giờ trong 24 giờ gần nhất">
              {premium?.history24h?.length > 0 ? (
                premium.history24h.map((pt) => {
                  const pct = pt.premiumPct || 0;
                  const heightPct = Math.max(8, Math.min(48, (Math.abs(pct) / maxAbsHistPct) * 48));
                  const isPos = pct >= 0;
                  const timeStr = new Date(pt.time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
                  return (
                    <div
                      key={pt.time}
                      className="cb-premium-bar-col"
                      title={`${timeStr}: ${fmtSignedUsd(pt.premiumUsd, 1)} (${fmtSignedPct(pct, 3)})`}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: `${heightPct}%`,
                          background: isPos ? 'var(--color-emerald-400)' : 'var(--color-rose-400)',
                          opacity: 0.85,
                          borderRadius: '2px',
                          transform: isPos ? 'translateY(-50%)' : 'translateY(50%)',
                        }}
                      />
                    </div>
                  );
                })
              ) : (
                <div className="font-mono text-slate-500" style={{ margin: 'auto', fontSize: '0.56rem' }}>
                  {loading ? 'Đang tải 24H Coinbase Premium...' : 'Chưa có lịch sử Coinbase'}
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
