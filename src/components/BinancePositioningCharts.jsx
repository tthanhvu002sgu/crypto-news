import { useEffect, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import DataOriginBadge from './DataOriginBadge';
import ModuleMenu from './ModuleMenu';
import SortableModuleItem from './SortableModuleItem';
import { useModuleVisibility } from '../context/ModuleVisibilityContext';
import { getBinancePositioningHistory } from '../services/leverageStressService';
import { buildChartData, POSITIONING_RANGES, positioningWindow } from '../services/binancePositioning';

function PositioningChart({ moduleId, title, tone, range, badge, data, options, loading, note, Chart, children }) {
  return (
    <div className="glass-panel chart-panel">
      <div className="chart-header positioning-chart-header">
        <h3 className={`chart-title font-mono ${tone}`}>{title}</h3>
        <div className="leverage-panel-actions">
          <DataOriginBadge origin="history" label={range} compact />
          {badge && <span className="chart-badge font-mono">{badge}</span>}
          <ModuleMenu moduleId={moduleId} />
        </div>
      </div>
      <div className="chart-body positioning-chart-body">
        {data ? <Chart data={data} options={options} role="img" aria-label={`${title} Binance ${range}`} /> : (
          <div className="chart-empty font-mono" role="status">
            {loading ? 'Đang tải biểu đồ…' : 'Không có dữ liệu Binance cho khung này.'}
          </div>
        )}
      </div>
      {note && <p className="leverage-note positioning-chart-note" role="status">{note}</p>}
      {children}
    </div>
  );
}

export default function BinancePositioningCharts({ isActive, theme, getChartOpts, openInterest }) {
  const { isModuleHidden, getGroupOrder, MODULES_CONFIG } = useModuleVisibility();
  const [range, setRange] = useState('24H');
  const [view, setView] = useState(() => ({ asOf: Date.now(), byRange: {} }));
  const showLs = !isModuleHidden('dash_ls_chart');
  const showOi = !isModuleHidden('dash_oi_chart');

  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;
    const metrics = [
      ...(showLs ? ['accounts', 'positions'] : []),
      ...(showOi ? ['oi'] : []),
    ];
    const refresh = async (force = false) => {
      const rows = await Promise.all(metrics.map(async (metric) => [
        metric, await getBinancePositioningHistory(metric, range, force),
      ]));
      if (cancelled) return;
      const asOf = Date.now();
      setView((previous) => ({
        asOf, byRange: { ...previous.byRange, [range]: Object.fromEntries(rows) },
      }));
    };
    refresh();
    const timer = window.setInterval(() => refresh(true), POSITIONING_RANGES[range].ttl);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isActive, range, showLs, showOi]);

  const entries = Object.fromEntries(Object.entries(view.byRange[range] ?? {}).map(([key, entry]) => {
    if (!entry || entry.expiresAt < view.asOf) return [key, null];
    const points = positioningWindow(entry.points, range, view.asOf);
    return [key, points.length ? { ...entry, points } : null];
  }));
  const history = Object.fromEntries(Object.entries(entries).map(([key, entry]) => [key, entry?.points]));
  const latestAccountRatio = history.accounts?.at(-1)?.value;
  const latestPositionRatio = history.positions?.at(-1)?.value;
  const isLight = theme === 'light';
  const lsData = buildChartData(range, history, [
    { key: 'accounts', label: 'Toàn bộ tài khoản', borderColor: isLight ? '#047857' : '#34d399', borderWidth: 2, pointRadius: 0 },
    { key: 'positions', label: 'Vị thế Top Trader', borderColor: isLight ? '#1d4ed8' : '#60a5fa', borderWidth: 2, pointRadius: 0 },
  ], view.asOf);
  const oiData = buildChartData(range, history, [{
    key: 'oi', label: 'OI (BTC)', borderRadius: 2, borderSkipped: false,
    backgroundColor: ({ dataIndex, dataset }) => {
      const previous = dataset.data[dataIndex - 1];
      const declines = previous != null && dataset.data[dataIndex] < previous;
      if (declines) return isLight ? '#be123c' : '#f43f5e';
      return isLight ? '#047857' : '#10b981';
    },
  }], view.asOf);
  const baseOptions = { ...getChartOpts(theme), animation: false };
  const lsOptions = {
    ...baseOptions,
    plugins: {
      ...baseOptions.plugins,
      legend: { display: true, labels: { color: baseOptions.scales.x.ticks.color, boxWidth: 12, padding: 14 } },
    },
  };
  const lsNote = lsData && [
    ['positions', 'vị thế Top Trader'], ['accounts', 'tỷ lệ tài khoản'],
  ].flatMap(([key, label]) => {
    if (entries[key] === null) return [`Thiếu chuỗi ${label}.`];
    if (entries[key]?.isStale) return [`Đang dùng chuỗi ${label} lưu tạm do lần cập nhật gần nhất thất bại.`];
    return [];
  }).join(' ');

  const selectRange = (event) => {
    const asOf = Date.now();
    setRange(event.currentTarget.value);
    setView((previous) => ({ ...previous, asOf }));
  };

  return (
    <>
      <div className="positioning-toolbar">
        <span>BTCUSDT Perpetual · Binance</span>
        <div className="etf-timeframe-toggle" role="group" aria-label="Khung lịch sử L/S và OI">
          {Object.keys(POSITIONING_RANGES).map((key) => (
            <button type="button" key={key} value={key} aria-pressed={range === key} className={`toggle-btn ${range === key ? 'active' : ''}`} onClick={selectRange}>{key}</button>
          ))}
        </div>
      </div>
      <div className={`charts-row positioning-charts ${showLs && showOi ? '' : 'positioning-charts-single'}`}>
        {getGroupOrder('hft_ls_oi_pair').map((moduleId) => {
          if (isModuleHidden(moduleId)) return null;
          return (
            <SortableModuleItem key={moduleId} groupKey="hft_ls_oi_pair" itemId={moduleId} isHorizontal label={MODULES_CONFIG[moduleId]?.label} style={{ minWidth: 0 }}>
              {moduleId === 'dash_ls_chart' ? (
                <PositioningChart
                  moduleId={moduleId} title="Long/Short Ratio" tone="text-emerald" range={range}
                  badge={latestAccountRatio != null ? `TK ${latestAccountRatio.toFixed(3)}` : null}
                  data={lsData} options={lsOptions} Chart={Line} note={lsNote}
                  loading={entries.accounts === undefined && entries.positions === undefined}
                >
                  <details className="leverage-method">
                    <summary>Cách đọc hai đường Long/Short</summary>
                    <p>Toàn bộ tài khoản đếm số tài khoản Long ròng và Short ròng trên Binance BTCUSDT. Mỗi tài khoản được tính một lần.</p>
                    <p>Vị thế Top Trader so khối lượng vị thế Long và Short của 20% tài khoản có số dư ký quỹ cao nhất. Tỷ lệ trên 1 nghiêng Long, dưới 1 nghiêng Short.</p>
                  </details>
                </PositioningChart>
              ) : (
                <PositioningChart
                  moduleId={moduleId} title="Open Interest (BTC)" tone="text-amber" range={range}
                  badge={openInterest > 0 ? `${(openInterest / 1000).toFixed(1)}K BTC hiện tại` : null}
                  data={oiData} options={baseOptions} Chart={Bar} loading={entries.oi === undefined}
                  note={entries.oi?.isStale ? 'Đang dùng OI lưu tạm do lần cập nhật gần nhất thất bại.' : null}
                />
              )}
              {moduleId === 'dash_ls_chart' && latestPositionRatio != null && (
                <p className="positioning-latest leverage-note">L/S vị thế Top Trader gần nhất {latestPositionRatio.toFixed(3)}</p>
              )}
            </SortableModuleItem>
          );
        })}
      </div>
    </>
  );
}
