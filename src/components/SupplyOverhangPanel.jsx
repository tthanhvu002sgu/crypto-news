import { useCallback, useState } from 'react';
import ModuleMenu from './ModuleMenu';
import { InfoTip } from './Tooltip';
import { useMarketRiskData } from './useMarketRiskData';
import { OVERHANG_FLOAT_PCT, OVERHANG_FDV_MULTIPLE } from '../services/valuationRiskEngine';
import { getSupplyOverhang, VALUATION_REFRESH_MS } from '../services/valuationRiskService';

const moduleId = 'scanner_supply_overhang';
const clampPct = (value) => Math.max(0, Math.min(100, value));

export default function SupplyOverhangPanel({ isActive, assets }) {
  const [highOnly, setHighOnly] = useState(false);
  const [query, setQuery] = useState('');
  const ids = [...new Set(assets.map(({ coingeckoId }) => coingeckoId).filter(Boolean))].sort().join(',');
  const load = useCallback(() => ids ? getSupplyOverhang(ids.split(',')) : Promise.resolve(null), [ids]);
  const data = useMarketRiskData(isActive && Boolean(ids), load, VALUATION_REFRESH_MS);
  const rows = assets.map(({ symbol, coingeckoId }) => ({
    symbol, metrics: coingeckoId ? data?.[coingeckoId] : null,
  }));
  const covered = rows.filter(({ metrics }) => metrics && (metrics.floatPct !== null || metrics.fdvToMc !== null)).length;
  const highCount = rows.filter(({ metrics }) => metrics?.high).length;
  const filtered = rows.filter(({ symbol, metrics }) =>
    symbol.toLowerCase().includes(query.trim().toLowerCase()) && (!highOnly || metrics?.high),
  );

  return (
    <section className="scanner-overhang-section" aria-label="Altcoin Supply Overhang">
      <div className="scanner-overhang-header">
        <div className="panel-title-with-tip">
          <h3 className="scanner-section-title">Rủi ro pha loãng và mở khóa cung (Supply Overhang)</h3>
          <InfoTip metricKey="supplyOverhang" label="Giải thích Supply Overhang" />
        </div>
        <div className="leverage-panel-actions">
          {data && highCount > 0 && (
            <span className="scanner-overhang-alert" role="status">{highCount} mã overhang cao</span>
          )}
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>

      {ids && data ? (
        <>
          <div className="scanner-filter-bar scanner-overhang-toolbar">
            <label className="filter-group">
              <span className="filter-label">Tìm mã</span>
              <input
                className="scanner-select"
                type="search"
                placeholder="VD: SOL, ARB..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label className="scanner-checkbox-label">
              <input type="checkbox" checked={highOnly} onChange={(event) => setHighOnly(event.target.checked)} />
              <span>Chỉ hiện cảnh báo ({highCount})</span>
            </label>
            <span className="filter-count-summary" role="status">
              {filtered.length} dòng · {covered}/{assets.length} tài sản có dữ liệu CoinGecko
            </span>
          </div>

          {filtered.length ? (
            <div className="scanner-table-scroll supply-overhang-table">
              <table className="scanner-table">
                <thead>
                  <tr>
                    <th scope="col">Mã</th>
                    <th scope="col">Float % (Lưu hành / Tối đa)</th>
                    <th scope="col">FDV / MC</th>
                    <th scope="col">Cảnh báo</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(({ symbol, metrics }) => {
                    const floatVal = metrics?.floatPct;
                    const isLowFloat = floatVal != null && floatVal <= OVERHANG_FLOAT_PCT;
                    return (
                      <tr key={symbol}>
                        <th scope="row">{symbol}</th>
                        <td>
                          {floatVal == null ? '-' : (
                            <div className="overhang-float-cell">
                              <div className="overhang-float-bar">
                                <div className={`overhang-float-fill ${isLowFloat ? 'is-low' : ''}`} style={{ width: `${clampPct(floatVal)}%` }} />
                              </div>
                              <span>{floatVal.toFixed(1)}%</span>
                            </div>
                          )}
                        </td>
                        <td className={metrics?.fdvToMc >= OVERHANG_FDV_MULTIPLE ? 'text-amber-400' : undefined}>
                          {metrics?.fdvToMc == null ? '-' : `${metrics.fdvToMc.toFixed(2)}×`}
                        </td>
                        <td>
                          {metrics?.high ? <span className="overhang-pill">Overhang cao</span> : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="scanner-overhang-empty">Không có tài sản khớp bộ lọc.</p>}
        </>
      ) : (
        <p className="scanner-overhang-empty" role="status">
          {!ids ? 'Cần snapshot Scanner có mã CoinGecko.' : data === undefined ? 'Đang tải dữ liệu cung từ CoinGecko...' : 'Chưa lấy được dữ liệu cung từ CoinGecko.'}
        </p>
      )}

      <details className="leverage-method scanner-overhang-method">
        <summary>Ngưỡng cảnh báo Supply Overhang</summary>
        <p>Float % = cung lưu hành / cung tối đa. Cờ bật khi Float ≤ {OVERHANG_FLOAT_PCT}% hoặc FDV / MC ≥ {OVERHANG_FDV_MULTIPLE}×. Thiếu cung tối đa thì Float hiển thị "-".</p>
      </details>
    </section>
  );
}
