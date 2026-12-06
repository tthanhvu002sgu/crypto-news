import { useEffect, useState } from 'react';
import ModuleMenu from './ModuleMenu';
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

  return (
    <section className="glass-panel panel-padded leverage-panel" aria-label="Stablecoin Supply Delta">
      <div className="chart-header">
        <h3 className="chart-title">Stablecoin Supply Delta</h3>
        <div className="leverage-panel-actions">
          {snapshot?.isStale && <span className="chart-badge text-amber" role="status">DỮ LIỆU CŨ</span>}
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>
      {snapshot ? (
        <>
          <dl className="leverage-metrics">
            <div>
              <dt>Cung lưu hành neo USD</dt>
              <dd>{usd.format(snapshot.supplyUsd)}</dd>
              <small>Mốc {utcDate.format(snapshot.date * 1000)} UTC</small>
            </div>
            {snapshot.windows.map(({ days, baselineDate, deltaUsd, deltaPct }) => (
              <div key={days}>
                <dt>Thay đổi {days}D</dt>
                <dd className={deltaUsd > 0 ? 'text-emerald' : deltaUsd < 0 ? 'text-rose' : undefined}>
                  {deltaUsd === null ? '—' : `${signedUsd.format(deltaUsd)} · ${signedPercent.format(deltaPct / 100)}`}
                </dd>
                <small>{deltaUsd === null ? 'Thiếu dữ liệu đúng mốc' : `So với ${utcDate.format(baselineDate * 1000)} UTC`}</small>
              </div>
            ))}
          </dl>
          <p className="leverage-note">DefiLlama · Cung stablecoin neo USD, quy đổi theo mệnh giá 1 USD.</p>
        </>
      ) : (
        <p className="leverage-note" role="status">
          {snapshot === undefined ? 'Đang tải lịch sử cung stablecoin…' : 'Chưa lấy được lịch sử cung từ DefiLlama.'}
        </p>
      )}
    </section>
  );
}
