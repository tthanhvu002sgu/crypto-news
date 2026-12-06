import ModuleMenu from './ModuleMenu';
import { InfoTip } from './Tooltip';
import { useMarketRiskData } from './useMarketRiskData';
import { getTreasuryRatios, TREASURY_COMPANIES, VALUATION_REFRESH_MS } from '../services/valuationRiskService';

const formatUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
const formatUnits = new Intl.NumberFormat('vi-VN');
const formatTime = new Intl.NumberFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const clampPct = (value) => Math.max(0, Math.min(100, value));

export default function DatMnavPanel({ isActive, moduleId }) {
  const data = useMarketRiskData(isActive, getTreasuryRatios, VALUATION_REFRESH_MS);

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="DAT mNAV Reflexivity">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h3 className="chart-title">DAT mNAV Reflexivity (Kho bạc Doanh nghiệp)</h3>
          <InfoTip metricKey="datMnav" label="Giải thích DAT mNAV Reflexivity" />
        </div>
        <ModuleMenu moduleId={moduleId} />
      </div>

      <div className="dat-mnav-grid">
        {(data ?? TREASURY_COMPANIES).map(({ ticker, id, asset, valuation }) => {
          // Gauge range 0.5x .. 2.5x -> 1.0x sits cleanly at 25%
          const ratio = valuation?.ratio ?? null;
          const meterPct = ratio != null ? clampPct(((ratio - 0.5) / 2.0) * 100) : null;
          const premiumPct = ratio != null ? (ratio - 1) * 100 : null;
          const toneClass = ratio == null ? '' : ratio > 1.15 ? 'text-emerald' : ratio < 1.0 ? 'text-rose' : 'text-amber';
          const barTone = ratio == null ? 'tone-slate' : ratio > 1.15 ? '' : ratio < 1.0 ? 'tone-rose' : 'tone-amber';

          return (
            <div key={ticker} className="dat-card">
              <div className="dat-card-top">
                <div>
                  <span className="dat-ticker">{ticker}</span>
                  <span className="leverage-note" style={{ marginLeft: 6 }}>· {asset} Treasury</span>
                </div>
                <span className={`dat-ratio ${toneClass}`}>
                  {ratio != null ? `${ratio.toFixed(2)}×` : '—'}
                </span>
              </div>

              {meterPct !== null && (
                <div>
                  <div className="risk-meter" title="Vạch 1.0×: ngưỡng hòa vốn phát hành cổ phiếu">
                    <div className={`risk-meter-fill ${barTone}`} style={{ width: `${meterPct}%` }} />
                    <span className="risk-meter-tick" style={{ left: '25%' }} />
                  </div>
                  <div className="risk-scale-labels">
                    <span>0.5×</span>
                    <span>1.0× (ngưỡng tắt lực mua)</span>
                    <span>2.5×</span>
                  </div>
                </div>
              )}

              {valuation ? (
                <div className="dat-stats-row">
                  <div>
                    <span className="dat-stat-label">Premium / Discount EV</span>
                    <span className={`dat-stat-val ${toneClass}`}>
                      {premiumPct > 0 ? '+' : ''}{premiumPct.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="dat-stat-label">Giá trị kho crypto</span>
                    <span className="dat-stat-val">{formatUsd.format(valuation.treasuryUsd)}</span>
                  </div>
                  <div>
                    <span className="dat-stat-label">Lượng nắm giữ</span>
                    <span className="dat-stat-val">{formatUnits.format(valuation.units)} {asset}</span>
                  </div>
                  <div>
                    <span className="dat-stat-label">{asset} / cổ phiếu</span>
                    <span className="dat-stat-val">
                      {valuation.unitsPerShare !== null ? valuation.unitsPerShare.toFixed(6) : '—'}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="leverage-note">{data === undefined ? 'Đang tải dữ liệu kho crypto…' : 'Chưa lấy được dữ liệu kho crypto'}</p>
              )}

              <div className="dat-card-foot">
                <span>
                  {valuation ? `${valuation.isStale ? 'Lưu tạm' : 'Cập nhật'} ${formatTime.format(valuation.fetchedAt)} ICT` : 'CoinGecko Treasuries'}
                </span>
                <a href={`https://www.coingecko.com/en/treasuries/companies/${id}`} target="_blank" rel="noreferrer">
                  Nguồn CoinGecko ↗
                </a>
              </div>
            </div>
          );
        })}
      </div>

      <details className="leverage-method">
        <summary>mNAV và vòng phản hồi</summary>
        <p>
          mNAV theo CoinGecko = Giá trị doanh nghiệp (EV = vốn hóa + nợ − tiền mặt) chia cho giá trị kho crypto.
          Khi mNAV &gt; 1,0×, công ty có dư địa phát hành cổ phiếu mua thêm coin; khi nén về ~1,0× hoặc thấp hơn, động cơ mua tự động tắt.
        </p>
      </details>
    </section>
  );
}
