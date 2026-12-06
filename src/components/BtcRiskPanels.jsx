import ModuleMenu from './ModuleMenu';
import { InfoTip } from './Tooltip';
import { useMarketRiskData } from './useMarketRiskData';
import { ADL_BASIS_THRESHOLD_PCT, ADL_OI_THRESHOLD_PCT } from '../services/adlStressEngine';
import { getBtcAdlStress, getBtcOiBaseline90d, LEVERAGE_REFRESH_MS } from '../services/leverageStressService';

const formatBtc = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const timeIct = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const formatPct = (value) => value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
const clampPct = (value) => Math.max(0, Math.min(100, value));
const ADL_LABELS = {
  ADL_STRESS: ['ADL STRESS', 'text-rose'],
  NO_SIGNAL: ['ỔN ĐỊNH', 'text-emerald'],
  PARTIAL: ['DỮ LIỆU MỘT PHẦN', 'text-amber'],
  INSUFFICIENT_DATA: ['THIẾU DỮ LIỆU', ''],
};

export function AdlStressPanel({ isActive, moduleId }) {
  const data = useMarketRiskData(isActive, getBtcAdlStress, LEVERAGE_REFRESH_MS);
  const [badgeLabel, badgeTone] = ADL_LABELS[data?.status ?? 'INSUFFICIENT_DATA'];
  const readyCount = data ? data.venues.filter(({ ready }) => ready).length : 0;

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="ADL Stress Radar">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h3 className="chart-title">ADL Stress Radar</h3>
          <InfoTip metricKey="adlStress" label="Giải thích ADL Stress Radar" />
        </div>
        <div className="leverage-panel-actions">
          <span className={`chart-badge font-mono ${badgeTone}`} role="status">
            {data === undefined ? 'ĐANG TẢI' : badgeLabel}
          </span>
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      {data ? (
        <div className="adl-venue-grid">
          {data.venues.map(({ code, basisPct, oiDeltaPct, stress, ready }) => (
            <div key={code} className={`adl-venue-cell ${stress ? 'is-stress' : !ready ? 'is-missing' : ''}`}>
              <div className="adl-venue-head">
                <span>{code}</span>
                <span className="adl-venue-dot" title={stress ? 'Cảnh báo ADL' : ready ? 'Bình thường' : 'Thiếu dữ liệu'} />
              </div>
              <div className="adl-venue-pair">
                <span className={basisPct != null && basisPct <= ADL_BASIS_THRESHOLD_PCT ? 'text-rose' : undefined}>
                  {formatPct(basisPct)}
                </span>
                <span className={oiDeltaPct != null && oiDeltaPct <= ADL_OI_THRESHOLD_PCT ? 'text-rose' : undefined}>
                  {formatPct(oiDeltaPct)}
                </span>
              </div>
              <div className="adl-venue-sub">
                <span>Basis hiện tại</span>
                <span>ΔOI 24h</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="leverage-note" role="status">Đang tải trạng thái Basis &amp; ΔOI 24h theo từng sàn…</p>
      )}

      <div className="leverage-footer-row">
        <span className="leverage-note">
          {data ? `ΔOI đến ${timeIct.format(data.end)} ICT · ${readyCount}/${data.venues.length} sàn đủ dữ liệu` : 'Ngưỡng: Basis ≤ −1% & ΔOI 24h ≤ −10%'}
        </span>
        <details className="leverage-method">
          <summary>Điều kiện ADL</summary>
          <p>
            Cờ bật khi cùng một sàn có giá perp thấp hơn chỉ số ít nhất {Math.abs(ADL_BASIS_THRESHOLD_PCT)}%
            và OI theo BTC giảm ít nhất {Math.abs(ADL_OI_THRESHOLD_PCT)}% trong 24h. Đây là chỉ báo gián tiếp vì hàng đợi ADL chỉ có ở cấp tài khoản.
          </p>
        </details>
      </div>
    </section>
  );
}

export function OiBaseline90dPanel({ isActive, moduleId }) {
  const data = useMarketRiskData(isActive, getBtcOiBaseline90d, LEVERAGE_REFRESH_MS);
  const pctl = data ? clampPct(data.percentile) : null;
  const pctlTone = pctl >= 90 ? 'tone-rose' : pctl >= 75 ? 'tone-amber' : '';
  const currentRatioToPeak = data && data.peakOiBtc > 0 ? clampPct((data.currentOiBtc / data.peakOiBtc) * 100) : null;

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="BTC Open Interest Baseline 90D">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h3 className="chart-title">BTC Open Interest Baseline 90D</h3>
          <InfoTip metricKey="oiBaseline90d" label="Giải thích OI Baseline 90D" />
        </div>
        <div className="leverage-panel-actions">
          {data && (
            <span className={`chart-badge font-mono ${pctl >= 90 ? 'text-rose' : pctl >= 75 ? 'text-amber' : 'text-emerald'}`}>
              P{Math.round(data.percentile)}
            </span>
          )}
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      {data ? (
        <dl className="leverage-metrics leverage-metrics-3col">
          <div>
            <dt><span>OI hiện tại</span></dt>
            <dd>{formatBtc.format(data.currentOiBtc)} BTC</dd>
            {currentRatioToPeak !== null && (
              <div className="risk-meter" title="Tỷ lệ so với đỉnh 90D">
                <div className="risk-meter-fill tone-cyan" style={{ width: `${currentRatioToPeak}%` }} />
              </div>
            )}
            <small>Đỉnh 90D: {formatBtc.format(data.peakOiBtc)} BTC</small>
          </div>
          <div>
            <dt><span>Phân vị 90D</span></dt>
            <dd className={pctl >= 90 ? 'text-rose' : pctl >= 75 ? 'text-amber' : undefined}>
              {data.percentile.toFixed(1)}%
            </dd>
            <div className="risk-meter" title="Vạch 75% / 90%">
              <div className={`risk-meter-fill ${pctlTone}`} style={{ width: `${pctl}%` }} />
              <span className="risk-meter-tick" style={{ left: '75%' }} />
              <span className="risk-meter-tick" style={{ left: '90%' }} />
            </div>
            <small>Vạch 75% / 90%</small>
          </div>
          <div>
            <dt><span>Giảm từ đỉnh 90D</span></dt>
            <dd>{data.drawdownPct.toFixed(1)}%</dd>
            <div className="risk-meter">
              <div className="risk-meter-fill tone-slate" style={{ width: `${clampPct(data.drawdownPct * 2)}%` }} />
            </div>
            <small>{data.sampleDays}/90 ngày UTC</small>
          </div>
        </dl>
      ) : (
        <p className="leverage-note" role="status">{data === undefined ? 'Đang tải lịch sử OI 90 ngày…' : 'Chưa đủ ít nhất 81/90 ngày OI từ Bybit hoặc OKX.'}</p>
      )}

      <div className="leverage-footer-row">
        <span className="leverage-note">
          {data ? `Cùng nhóm sàn: ${data.venues.join(', ')}${data.venues.length === 1 ? ' (1 sàn)' : ''}` : 'Nguồn 90D: Bybit & OKX'}
        </span>
        <details className="leverage-method">
          <summary>Cách tính 90D</summary>
          <p>So OI hiện tại với các mốc UTC đã đóng trong 90 ngày của cùng nhóm sàn (Bybit và OKX qua proxy khi khả dụng).</p>
        </details>
      </div>
    </section>
  );
}
