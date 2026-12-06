import ModuleMenu from './ModuleMenu';
import { InfoTip } from './Tooltip';
import { LEVERAGE_VENUES } from '../services/leverageStressEngine';

const RISK_LABELS = {
  CALM: ['CALM', 'text-emerald'],
  HEATED: ['HEATED', 'text-amber'],
  CASCADE_RISK: ['CASCADE RISK', 'text-rose'],
  INSUFFICIENT_DATA: ['THIẾU DỮ LIỆU', ''],
};
const usdFormat = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2,
});
const btcFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const timestampFormat = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh',
});
const unavailable = '—';
const TIMING_LABELS = { oi: 'OI', funding: 'Funding', spot: 'Spot' };
const FRAGILITY_LABELS = {
  FRAGILE: ['DỄ VỠ', 'text-amber'],
  CASCADING: ['ĐANG CASCADE', 'text-rose'],
  DELEVERAGED: ['ĐÃ GIẢM ĐÒN BẨY', 'text-emerald'],
  NO_SIGNAL: ['ỔN ĐỊNH', 'text-emerald'],
  INSUFFICIENT_DATA: ['THIẾU DỮ LIỆU', ''],
};
const FLOW_STATUS = {
  MISSING_API_KEY: 'Cần API key Coinalyze trong Cài đặt để xác nhận cascade hoặc giảm đòn bẩy.',
  PROXY_UNAVAILABLE: 'Cần bản có proxy Coinalyze để lấy dữ liệu thanh lý trên máy chủ.',
};
const formatUsd = (value) => value == null ? unavailable : usdFormat.format(value);
const formatRatio = (value) => value == null ? unavailable : value === Infinity ? '∞' : `${value.toFixed(1)}×`;
const formatChange = (value) => value == null ? unavailable : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
const clampPct = (value) => Math.max(0, Math.min(100, value));

function MarketFragility({ fragility }) {
  const depth = fragility?.depth;
  const flow = fragility?.flow;
  const oi = fragility?.oiChange;
  const truncatedDepth = depth?.truncatedDepth;
  const showLowerBound = !depth?.venues.length && truncatedDepth != null;
  const [phase, tone] = FRAGILITY_LABELS[fragility?.phase ?? 'INSUFFICIENT_DATA'];
  const badge = fragility?.phase === 'INSUFFICIENT_DATA' && (oi || depth?.venues.length || truncatedDepth)
    ? 'DỮ LIỆU MỘT PHẦN'
    : phase;

  const bidVal = showLowerBound ? truncatedDepth?.bidUsd : depth?.bidUsd;
  const askVal = showLowerBound ? truncatedDepth?.askUsd : depth?.askUsd;
  const totalDepth = (bidVal ?? 0) + (askVal ?? 0);
  const bidShare = totalDepth > 0 ? clampPct((bidVal / totalDepth) * 100) : 50;
  const pressurePct = depth?.pressure != null && Number.isFinite(depth.pressure)
    ? clampPct((depth.pressure / 150) * 100)
    : null;
  const pressureTone = depth?.pressure >= 100 ? 'tone-rose' : depth?.pressure >= 65 ? 'tone-amber' : '';

  return (
    <div className="market-fragility">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h4 className="chart-title">Market Fragility (Slippage-at-Risk &amp; Forced Flow)</h4>
          <InfoTip metricKey="marketFragility" label="Giải thích Market Fragility" />
        </div>
        <span className={`chart-badge font-mono ${tone}`} role="status">{fragility ? badge : 'ĐANG TẢI'}</span>
      </div>

      <dl className="leverage-metrics leverage-metrics-4col">
        <div>
          <dt>
            <span>Độ sâu bid / ask ±2%</span>
            <InfoTip metricKey="depthBand2Pct" label="Giải thích độ sâu sổ lệnh" />
          </dt>
          <dd>{showLowerBound
            ? `≥${formatUsd(truncatedDepth.bidUsd)} / ≥${formatUsd(truncatedDepth.askUsd)}`
            : `${formatUsd(depth?.bidUsd)} / ${formatUsd(depth?.askUsd)}`}</dd>
          {totalDepth > 0 && (
            <div className="depth-split-bar" title={`Bid ${bidShare.toFixed(0)}% / Ask ${(100 - bidShare).toFixed(0)}%`}>
              <div className="depth-split-bid" style={{ width: `${bidShare}%` }} />
              <div className="depth-split-ask" style={{ width: `${100 - bidShare}%` }} />
            </div>
          )}
          <small>{showLowerBound ? 'Tối thiểu quan sát được' : depth?.venues.join(', ') || 'Chưa có sổ lệnh đủ dải'}</small>
        </div>

        <div>
          <dt>
            <span>OI / độ sâu bid · ask</span>
            <InfoTip metricKey="oiToDepth" label="Giải thích OI trên độ sâu" />
          </dt>
          <dd className={depth?.pressure >= 100 ? 'text-rose' : depth?.pressure >= 65 ? 'text-amber' : undefined}>
            {formatRatio(depth?.oiToBid)} / {formatRatio(depth?.oiToAsk)}
          </dd>
          {pressurePct !== null && (
            <div className="risk-meter" title="Ngưỡng dễ vỡ: 100×">
              <div className={`risk-meter-fill ${pressureTone}`} style={{ width: `${pressurePct}%` }} />
              <span className="risk-meter-tick" style={{ left: '66.7%' }} />
            </div>
          )}
          <small>{depth?.venues.length ? `${Math.round(depth.oiCoverage * 100)}% OI có sổ lệnh đủ dải` : 'Cần sổ lệnh đủ dải ±2%'}</small>
        </div>

        <div>
          <dt>
            <span>ΔOI theo BTC · 15p</span>
            <InfoTip metricKey="forcedFlow15m" label="Giải thích biến động OI 15 phút" />
          </dt>
          <dd className={oi?.oiDeltaPct <= -0.5 ? 'text-rose' : oi?.oiDeltaPct > 0.3 ? 'text-emerald' : undefined}>
            {formatChange(oi?.oiDeltaPct)}
          </dd>
          <small>{oi?.priorThirtyMinOiDeltaPct != null ? `30p trước: ${formatChange(oi.priorThirtyMinOiDeltaPct)}` : unavailable}</small>
        </div>

        <div>
          <dt>
            <span>Thanh lý đa sàn · 15p</span>
            <InfoTip metricKey="forcedFlow15m" label="Giải thích thanh lý 15 phút" />
          </dt>
          <dd className={flow?.liquidationUsd >= 1_000_000 ? 'text-rose' : undefined}>
            {formatUsd(flow?.liquidationUsd)}
          </dd>
          <small>{flow ? `TB 2 khung trước: ${formatUsd(flow.priorMeanLiquidationUsd)}` : unavailable}</small>
        </div>
      </dl>

      {depth?.truncated.length > 0 && (
        <p className="leverage-note">Sổ lệnh công khai chưa tới biên ±2% ở {depth.truncated.join(', ')} (đã loại khỏi tỷ lệ OI/độ sâu).</p>
      )}
      {fragility && !flow && (
        <p className="leverage-note">
          {FLOW_STATUS[fragility.liquidationStatus] ?? (fragility.liquidationStatus
            ? 'Chưa đủ dữ liệu ΔOI và thanh lý đồng thời từ hai sàn để xác nhận trạng thái.'
            : 'Đang tải dữ liệu thanh lý đa sàn.')}
        </p>
      )}
      <div className="leverage-footer-row">
        <span className="leverage-note">
          {flow
            ? `Khung đóng ${timestampFormat.format(flow.end)} ICT · ${flow.venues.join(', ')} · Coinalyze`
            : oi
              ? `ΔOI đóng ${timestampFormat.format(oi.end)} ICT · ${oi.venues.join(', ')} · API công khai`
              : 'Chưa có khung 15 phút đồng bộ'}
        </span>
        <details className="leverage-method">
          <summary>Ngưỡng Market Fragility</summary>
          <p>
            Dễ vỡ khi phân vị OI 30D ≥ 75% và OI ≥ 100× phía sổ lệnh mỏng hơn trong dải ±2%.
            Đang cascade khi ΔOI 15p ≤ −0,5% và thanh lý ≥ 1 triệu USD/15p (gấp đôi TB 2 khung trước hoặc duy trì ≥ 50% khung stress liền trước).
            Đã giảm đòn bẩy khi OI mất ≥ 1% trong 30p trước, thanh lý hạ ≤ 50% đỉnh và OI hiện giảm ≤ 0,15%. Các ngưỡng chưa backtest.
          </p>
        </details>
      </div>
    </div>
  );
}

export default function LeverageStressPanel({ snapshot, fragility, moduleId }) {
  const loading = snapshot === undefined;
  const risk = snapshot?.isStale ? 'INSUFFICIENT_DATA' : snapshot?.risk ?? 'INSUFFICIENT_DATA';
  const [riskLabel, riskClass] = RISK_LABELS[risk];
  const baseline = snapshot?.baseline;
  const venues = snapshot?.venues.map(({ code }) => code) ?? [];
  const funding = snapshot?.weightedFundingPct8h;
  const spot = snapshot?.spotVenues ?? [];

  const pctl = baseline ? clampPct(baseline.percentile) : null;
  const pctlTone = pctl >= 90 ? 'tone-rose' : pctl >= 75 ? 'tone-amber' : '';
  const ddPct = baseline ? clampPct(baseline.drawdownPct * 2) : null;
  const fundingTone = funding == null ? '' : (funding >= 0.04 || funding <= -0.025) ? 'text-rose' : (funding >= 0.025 || funding <= -0.015) ? 'text-amber' : '';
  const oiSpotPct = snapshot?.oiToSpot != null ? clampPct((snapshot.oiToSpot / 2.5) * 100) : null;
  const oiSpotTone = snapshot?.oiToSpot >= 2 ? 'tone-rose' : snapshot?.oiToSpot >= 1.5 ? 'tone-amber' : '';

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="Leverage Stress & Deleveraging Radar">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h3 className="chart-title">Leverage Stress &amp; Deleveraging Radar</h3>
          <InfoTip metricKey="leverageStress" label="Giải thích Leverage Stress Radar" />
        </div>
        <div className="leverage-panel-actions">
          <span className={`chart-badge font-mono ${riskClass}`} role="status">
            {loading ? 'ĐANG TẢI' : riskLabel}
          </span>
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      <dl className="leverage-metrics leverage-metrics-5col">
        <div>
          <dt><span>OI BTC tổng hợp</span></dt>
          <dd>{snapshot?.totalOiUsd != null ? usdFormat.format(snapshot.totalOiUsd) : unavailable}</dd>
          <small>{snapshot?.totalOiBtc != null ? `${btcFormat.format(snapshot.totalOiBtc)} BTC · ${venues.length}/${LEVERAGE_VENUES.length} sàn` : unavailable}</small>
        </div>

        <div>
          <dt>
            <span>Phân vị OI 30D</span>
            <InfoTip metricKey="oiPercentile30d" label="Giải thích phân vị OI 30D" />
          </dt>
          <dd className={pctl >= 90 ? 'text-rose' : pctl >= 75 ? 'text-amber' : undefined}>
            {baseline ? `${baseline.percentile.toFixed(1)}%` : unavailable}
          </dd>
          {pctl !== null && (
            <div className="risk-meter" title="Ngưỡng HEATED 75% · CASCADE 90%">
              <div className={`risk-meter-fill ${pctlTone}`} style={{ width: `${pctl}%` }} />
              <span className="risk-meter-tick" style={{ left: '75%' }} />
              <span className="risk-meter-tick" style={{ left: '90%' }} />
            </div>
          )}
          <small>Theo BTC · vạch 75% / 90%</small>
        </div>

        <div>
          <dt>
            <span>OI giảm từ đỉnh 30D</span>
            <InfoTip metricKey="oiDrawdown30d" label="Giải thích mức giảm OI từ đỉnh" />
          </dt>
          <dd>{baseline ? `${baseline.drawdownPct.toFixed(1)}%` : unavailable}</dd>
          {ddPct !== null && (
            <div className="risk-meter">
              <div className="risk-meter-fill tone-cyan" style={{ width: `${ddPct}%` }} />
            </div>
          )}
          <small>{baseline ? `${baseline.sampleDays}/30 ngày · ${baseline.venues.length} sàn` : unavailable}</small>
        </div>

        <div>
          <dt>
            <span>Funding trọng số OI</span>
            <InfoTip metricKey="oiWeightedFunding" label="Giải thích Funding trọng số OI" />
          </dt>
          <dd className={fundingTone}>{funding != null ? `${funding > 0 ? '+' : ''}${funding.toFixed(4)}%` : unavailable}</dd>
          <small>{funding != null ? `Kỳ 8h · phủ ${Math.round(snapshot.fundingCoverage * 100)}% OI` : 'Kỳ 8h'}</small>
        </div>

        <div>
          <dt>
            <span>OI / Spot Vol 24H</span>
            <InfoTip metricKey="oiToSpot" label="Giải thích tỷ lệ OI trên Spot" />
          </dt>
          <dd className={snapshot?.oiToSpot >= 2 ? 'text-rose' : snapshot?.oiToSpot >= 1.5 ? 'text-amber' : undefined}>
            {snapshot?.oiToSpot != null ? `${snapshot.oiToSpot.toFixed(2)}×` : unavailable}
          </dd>
          {oiSpotPct !== null && (
            <div className="risk-meter" title="Ngưỡng HEATED 1.5× · CASCADE 2.0×">
              <div className={`risk-meter-fill ${oiSpotTone}`} style={{ width: `${oiSpotPct}%` }} />
              <span className="risk-meter-tick" style={{ left: '60%' }} />
              <span className="risk-meter-tick" style={{ left: '80%' }} />
            </div>
          )}
          <small>{spot.length > 0 ? `${spot.length} sàn khớp OI & spot` : unavailable}</small>
        </div>
      </dl>

      {!loading && !snapshot && <p className="leverage-note">Không lấy được OI từ các sàn. Radar sẽ tự thử lại.</p>}

      <MarketFragility fragility={fragility} />

      <div className="leverage-footer-row">
        <span className="leverage-note">
          {snapshot
            ? `${snapshot.isStale ? 'Lưu tạm' : 'Cập nhật'} ${timestampFormat.format(snapshot.timestamp)} ICT · ${venues.join(', ')}`
            : 'Đang đồng bộ 5 sàn phái sinh'}
        </span>
        <details className="leverage-method">
          <summary>Nguồn và cách tính</summary>
          <p>
            OI theo một phía của hợp đồng BTC perpetual. Phân vị và mức giảm từ đỉnh dùng cùng nhóm sàn theo BTC.
            {baseline && ` Nhóm 30D: ${baseline.venues.join(', ')}.`}
            {spot.length > 0 && ` OI/Spot 24h: ${spot.join(', ')}.`}
          </p>
          {snapshot?.venues.some(({ timing }) => timing) && (
            <ul className="leverage-note">
              {snapshot.venues.filter(({ timing }) => timing).map(({ code, timing }) => (
                <li key={code}>{code} · {Object.entries(timing).flatMap(([metric, time]) => {
                  if (!time) return [];
                  const label = time.sourceAt !== null ? 'giờ nguồn' : 'giờ nhận';
                  return [`${TIMING_LABELS[metric]} ${timestampFormat.format(time.sourceAt ?? time.receivedAt)} (${label}, ICT)`];
                }).join(' · ')}</li>
              ))}
            </ul>
          )}
          <p>
            Cần ≥ 3 sàn có ≥ 27 ngày OI chung, ≥ 3 sàn có spot và funding phủ ≥ 80% OI từ ≥ 3 sàn.
            HEATED: phân vị ≥ 75%, OI/spot ≥ 1,5× hoặc funding 8h ≥ +0,025% / ≤ −0,015%.
            CASCADE RISK: đồng thời phân vị ≥ 90%, OI/spot ≥ 2× và funding ≥ +0,040% / ≤ −0,025%. Chưa backtest.
          </p>
        </details>
      </div>
    </section>
  );
}
