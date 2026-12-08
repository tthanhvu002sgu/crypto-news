import { useEffect, useState } from 'react';
import ModuleMenu from './ModuleMenu';
import { InfoTip } from './Tooltip';
import { getStablecoinSupplyDelta, STABLECOIN_SUPPLY_REFRESH_MS } from '../services/stablecoinSupply';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2,
});
const signedUsd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2, signDisplay: 'exceptZero',
});
const signedPercent = new Intl.NumberFormat('vi-VN', {
  style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero',
});
const utcDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'UTC' });

export default function StablecoinSupplyPanel({ isActive, moduleId }) {
  const [snapshot, setSnapshot] = useState(undefined);
  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;
    const refresh = async () => {
      const result = await getStablecoinSupplyDelta();
      if (!cancelled) setSnapshot(result);
    };
    refresh();
    const timer = window.setInterval(refresh, STABLECOIN_SUPPLY_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isActive]);

  const w30 = snapshot?.windows?.find(({ days }) => days === 30);
  const meterMaxPct = Math.max(10, ...(snapshot?.windows ?? []).map(({ deltaPct }) => Math.abs(deltaPct ?? 0)));
  const flowBadge = snapshot?.isStale
    ? ['DỮ LIỆU CŨ', 'text-amber']
    : w30?.deltaUsd > 0
      ? ['MỞ RỘNG CUNG', 'text-emerald']
      : w30?.deltaUsd < 0
        ? ['CO HẸP CUNG', 'text-rose']
        : null;

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="Stablecoin Supply Delta">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h3 className="chart-title">Stablecoin Supply Delta (Thanh khoản USD ròng)</h3>
          <InfoTip metricKey="stablecoinSupplyDelta" label="Giải thích Stablecoin Supply Delta" />
        </div>
        <div className="leverage-panel-actions">
          {flowBadge && <span className={`chart-badge font-mono ${flowBadge[1]}`} role="status">{flowBadge[0]}</span>}
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      {snapshot ? (
        <>
          <dl className="leverage-metrics leverage-metrics-3col">
            <div>
              <dt><span>Tổng cung neo USD</span></dt>
              <dd>{usd.format(snapshot.supplyUsd)}</dd>
              <small>Mốc {utcDate.format(snapshot.date * 1000)} UTC · DefiLlama</small>
            </div>
            {snapshot.windows.map(({ days, baselineDate, deltaUsd, deltaPct }) => {
              const barWidth = deltaPct != null ? (Math.abs(deltaPct) / meterMaxPct) * 100 : null;
              const tone = deltaUsd > 0 ? '' : deltaUsd < 0 ? 'tone-rose' : 'tone-slate';
              return (
                <div key={days}>
                  <dt><span>Biến động ròng {days} ngày</span></dt>
                  <dd className={deltaUsd > 0 ? 'text-emerald' : deltaUsd < 0 ? 'text-rose' : undefined}>
                    {deltaUsd === null ? '—' : `${signedUsd.format(deltaUsd)} (${signedPercent.format(deltaPct / 100)})`}
                  </dd>
                  {barWidth !== null && (
                    <div className="risk-meter">
                      <div className={`risk-meter-fill ${tone}`} style={{ width: `${barWidth}%` }} />
                    </div>
                  )}
                  <small>{deltaUsd === null ? 'Thiếu dữ liệu đúng mốc' : `So với ${utcDate.format(baselineDate * 1000)} UTC`}</small>
                </div>
              );
            })}
          </dl>
          <p className="leverage-note">Độc lập với giá BTC · đo trực tiếp dòng tiền fiat nạp/rút khỏi hệ sinh thái crypto (mệnh giá 1 USD).</p>
        </>
      ) : (
        <p className="leverage-note" role="status">
          {snapshot === undefined ? 'Đang tải lịch sử cung stablecoin…' : 'Chưa lấy được lịch sử cung từ DefiLlama.'}
        </p>
      )}
    </section>
  );
}
