import { memo, useEffect, useState } from 'react';
import ModuleMenu from './ModuleMenu';
import { InfoTip } from './Tooltip';
import { subscribeAggTrades } from '../services/websocket';
import { createVpin, VPIN_ALERT_LEVEL, VPIN_BUCKET_BTC, VPIN_MAX_GAP_MS, VPIN_WINDOW_SIZE } from '../services/vpinEngine';

const clampPct = (value) => Math.max(0, Math.min(100, value));

export default memo(function VpinPanel({ isActive, moduleId, futuresStatus }) {
  const [engine] = useState(() => createVpin());
  const [reading, setReading] = useState(null);
  useEffect(() => subscribeAggTrades(engine.addTrade), [engine]);
  useEffect(() => {
    if (!isActive) return;
    const refresh = () => {
      const data = engine.read();
      setReading({ ...data, stale: data.timestamp !== null && Date.now() - data.timestamp > VPIN_MAX_GAP_MS });
    };
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, [engine, isActive]);

  const interrupted = futuresStatus === 'disconnected' || reading?.stale;
  const value = futuresStatus === 'connected' && !interrupted ? reading?.value : null;
  const high = value != null && value >= VPIN_ALERT_LEVEL;
  const buckets = interrupted ? 0 : (reading?.completedBuckets ?? 0);
  const bucketPct = clampPct((buckets / VPIN_WINDOW_SIZE) * 100);
  const vpinPct = value != null ? clampPct(value * 100) : null;
  const alertTickPct = clampPct(VPIN_ALERT_LEVEL * 100);

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="VPIN · Order Flow Toxicity">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h3 className="chart-title">VPIN · Order Flow Toxicity</h3>
          <InfoTip metricKey="vpinToxicity" label="Giải thích VPIN Order Flow Toxicity" />
        </div>
        <div className="leverage-panel-actions">
          <span className={`chart-badge font-mono ${high ? 'text-rose' : value != null ? 'text-emerald' : 'text-amber'}`} role="status">
            {interrupted ? 'LUỒNG GIAO DỊCH GIÁN ĐOẠN' : value == null ? 'ĐANG TÍCH LŨY' : high ? 'MẤT CÂN BẰNG CAO' : 'DƯỚI NGƯỠNG CẢNH BÁO'}
          </span>
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      <dl className="leverage-metrics leverage-metrics-2col">
        <div>
          <dt><span>Chỉ số VPIN (0–1)</span></dt>
          <dd className={high ? 'text-rose' : value != null ? 'text-emerald' : undefined}>
            {value == null ? '—' : value.toFixed(3)}
          </dd>
          <div className="risk-meter" title={`Ngưỡng cảnh báo: ${VPIN_ALERT_LEVEL}`}>
            <div className={`risk-meter-fill ${high ? 'tone-rose' : value != null ? '' : 'tone-slate'}`} style={{ width: `${vpinPct ?? 0}%` }} />
            <span className="risk-meter-tick" style={{ left: `${alertTickPct}%` }} />
          </div>
          <div className="risk-scale-labels">
            <span>0.0 (cân bằng)</span>
            <span>Ngưỡng {VPIN_ALERT_LEVEL}</span>
            <span>1.0 (độc hại)</span>
          </div>
        </div>

        <div>
          <dt><span>Tiến độ tích lũy Bucket</span></dt>
          <dd>{interrupted ? '—' : buckets} / {VPIN_WINDOW_SIZE}</dd>
          <div className="risk-meter">
            <div className="risk-meter-fill tone-cyan" style={{ width: `${bucketPct}%` }} />
          </div>
          <small>{VPIN_BUCKET_BTC} BTC mỗi bucket · Binance BTCUSDT Perp</small>
        </div>
      </dl>

      <details className="leverage-method">
        <summary>Cách tính từ giao dịch Binance</summary>
        <p>
          Dùng luồng taker mua/bán trên Binance BTCUSDT Perpetual, chia vào các bucket cố định {VPIN_BUCKET_BTC} BTC và lấy
          trung bình mức lệch tuyệt đối của {VPIN_WINDOW_SIZE} bucket đầy gần nhất. Tự tích lũy lại khi đứt luồng. Ngưỡng {VPIN_ALERT_LEVEL} chưa backtest.
        </p>
      </details>
    </section>
  );
});
