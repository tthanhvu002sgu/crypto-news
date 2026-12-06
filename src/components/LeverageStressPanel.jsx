import ModuleMenu from './ModuleMenu';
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
  NO_SIGNAL: ['CHƯA CÓ TÍN HIỆU', ''],
  INSUFFICIENT_DATA: ['THIẾU DỮ LIỆU', ''],
};
const FLOW_STATUS = {
  MISSING_API_KEY: 'Cần API key Coinalyze trong Cài đặt để xác nhận cascade hoặc giảm đòn bẩy.',
  PROXY_UNAVAILABLE: 'Cần bản có proxy Coinalyze để lấy dữ liệu thanh lý trên máy chủ.',
};
const formatUsd = (value) => value == null ? unavailable : usdFormat.format(value);
const formatRatio = (value) => value == null ? unavailable : value === Infinity ? '∞' : `${value.toFixed(1)}×`;
const formatChange = (value) => value == null ? unavailable : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;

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
  return (
    <div className="market-fragility">
      <div className="chart-header">
        <h4 className="chart-title">Market Fragility</h4>
        <span className={`chart-badge font-mono ${tone}`} role="status">{fragility ? badge : 'ĐANG TẢI'}</span>
      </div>
      <dl className="leverage-metrics">
        <div>
          <dt>Độ sâu bid / ask ±2%</dt>
          <dd>{showLowerBound
            ? `≥${formatUsd(truncatedDepth.bidUsd)} / ≥${formatUsd(truncatedDepth.askUsd)}`
            : `${formatUsd(depth?.bidUsd)} / ${formatUsd(depth?.askUsd)}`}</dd>
          <small>{showLowerBound ? 'Tối thiểu quan sát được' : depth?.venues.join(', ') || 'Chưa có sổ lệnh đủ dải'}</small>
        </div>
        <div>
          <dt>OI / độ sâu bid · ask</dt>
          <dd>{formatRatio(depth?.oiToBid)} / {formatRatio(depth?.oiToAsk)}</dd>
          <small>{depth?.venues.length ? `${Math.round(depth.oiCoverage * 100)}% OI có sổ lệnh đủ dải` : 'Cần sổ lệnh đủ dải ±2%'}</small>
        </div>
        <div>
          <dt>ΔOI theo BTC · 15 phút</dt>
          <dd>{formatChange(oi?.oiDeltaPct)}</dd>
          <small>{oi?.priorThirtyMinOiDeltaPct != null ? `30 phút trước ${formatChange(oi.priorThirtyMinOiDeltaPct)}` : unavailable}</small>
        </div>
        <div>
          <dt>Thanh lý đa sàn · 15 phút</dt>
          <dd>{formatUsd(flow?.liquidationUsd)}</dd>
          <small>{flow ? `TB hai khung trước ${formatUsd(flow.priorMeanLiquidationUsd)}` : unavailable}</small>
        </div>
      </dl>
      {depth?.truncated.length > 0 && <p className="leverage-note">Snapshot sổ lệnh công khai chưa tới biên ±2% ở {depth.truncated.join(', ')}. Tỷ lệ OI / độ sâu chỉ tính trên sàn đủ dải.</p>}
      {flow && <p className="leverage-note">Khung đóng lúc {timestampFormat.format(flow.end)} ICT · {flow.venues.join(', ')} · Coinalyze</p>}
      {!flow && oi && <p className="leverage-note">ΔOI đóng lúc {timestampFormat.format(oi.end)} ICT · {oi.venues.join(', ')} · API công khai</p>}
      {fragility && !flow && (
        <p className="leverage-note">
          {FLOW_STATUS[fragility.liquidationStatus] ?? (fragility.liquidationStatus
            ? 'Chưa đủ dữ liệu ΔOI và thanh lý đồng thời từ hai sàn để xác nhận trạng thái.'
            : 'Đang tải dữ liệu thanh lý đa sàn.')}
        </p>
      )}
      <details className="leverage-method">
        <summary>Ngưỡng Market Fragility</summary>
        <p>
          Dễ vỡ khi phân vị OI 30D từ 75% và OI gấp ít nhất 100 lần phía sổ lệnh mỏng hơn trong dải ±2%.
          Đang cascade khi ΔOI 15 phút giảm ít nhất 0,5% và thanh lý đạt 1 triệu USD mỗi 15 phút,
          đồng thời gấp đôi mức trung bình hai khung trước hoặc còn ít nhất 50% nhịp của một khung stress liền trước.
          Đã giảm đòn bẩy khi OI mất ít nhất 1% trong 30 phút trước, thanh lý 15 phút mới nhất tối đa bằng nửa đỉnh
          hai khung trước sau khi từng đạt 1 triệu USD, và OI hiện giảm tối đa 0,15%. Các ngưỡng chưa được backtest.
        </p>
      </details>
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

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="Leverage Stress & Deleveraging Radar">
      <div className="chart-header">
        <h3 className="chart-title">Leverage Stress &amp; Deleveraging Radar</h3>
        <div className="leverage-panel-actions">
          <span className={`chart-badge font-mono ${riskClass}`} role="status">
            {loading ? 'ĐANG TẢI' : riskLabel}
          </span>
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      <dl className="leverage-metrics">
        <div>
          <dt>OI BTC tổng hợp</dt>
          <dd>{snapshot?.totalOiUsd != null ? usdFormat.format(snapshot.totalOiUsd) : unavailable}</dd>
          <small>{snapshot?.totalOiBtc != null ? `${btcFormat.format(snapshot.totalOiBtc)} BTC · ${venues.length}/${LEVERAGE_VENUES.length} sàn` : unavailable}</small>
        </div>
        <div>
          <dt>Phân vị OI 30D</dt>
          <dd>{baseline ? `${baseline.percentile.toFixed(1)}%` : unavailable}</dd>
          <small>OI tính theo BTC</small>
        </div>
        <div>
          <dt>OI giảm từ đỉnh 30D</dt>
          <dd>{baseline ? `${baseline.drawdownPct.toFixed(1)}%` : unavailable}</dd>
          <small>{baseline ? `${baseline.sampleDays}/30 ngày · ${baseline.venues.length} sàn` : unavailable}</small>
        </div>
        <div>
          <dt>Funding theo trọng số OI</dt>
          <dd>{funding != null ? `${funding > 0 ? '+' : ''}${funding.toFixed(4)}%` : unavailable}</dd>
          <small>{funding != null ? `Kỳ 8h · ${Math.round(snapshot.fundingCoverage * 100)}% OI` : 'Kỳ 8h'}</small>
        </div>
        <div>
          <dt>OI / Spot Volume 24H</dt>
          <dd>{snapshot?.oiToSpot != null ? `${snapshot.oiToSpot.toFixed(2)}×` : unavailable}</dd>
          <small>{spot.length > 0 ? `${spot.length} sàn có cả OI và spot` : unavailable}</small>
        </div>
      </dl>

      {!loading && !snapshot && <p className="leverage-note">Không lấy được OI từ các sàn. Radar sẽ tự thử lại.</p>}
      {snapshot && (
        <p className="leverage-note">
          {snapshot.isStale ? 'Dữ liệu lưu tạm lấy lúc' : 'Lấy dữ liệu lúc'} {timestampFormat.format(snapshot.timestamp)} ICT
          {' · '}{venues.join(', ')}
        </p>
      )}
      <MarketFragility fragility={fragility} />
      <details className="leverage-method">
        <summary>Nguồn và cách tính</summary>
        <p>
          OI theo một phía của hợp đồng BTC perpetual. Phân vị và mức giảm so với đỉnh dùng cùng nhóm sàn
          cho OI hiện tại và lịch sử theo BTC.
          {baseline && ` Nhóm 30D gồm ${baseline.venues.join(', ')}.`}
          {spot.length > 0 && ` Tỷ lệ OI/spot 24h dùng ${spot.join(', ')}.`}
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
          Cần tối thiểu 3 sàn có ít nhất 27 ngày OI chung, 3 sàn có spot và funding bao phủ ít nhất 80% OI
          từ 3 sàn. HEATED khi phân vị từ 75%, OI/spot từ 1,5× hoặc funding 8h từ +0,025% hay xuống −0,015%.
          CASCADE RISK khi đồng thời đạt phân vị 90%, OI/spot 2× và funding từ +0,040% hay xuống −0,025%.
          Các ngưỡng dùng để theo dõi rủi ro thanh lý dây chuyền và chưa được hiệu chỉnh bằng backtest.
        </p>
      </details>
    </section>
  );
}
