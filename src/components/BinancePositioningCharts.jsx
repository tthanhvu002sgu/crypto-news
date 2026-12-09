import { useEffect, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import DataOriginBadge from './DataOriginBadge';
import ModuleMenu from './ModuleMenu';
import SortableModuleItem from './SortableModuleItem';
import { useModuleVisibility } from '../context/ModuleVisibilityContext';
import { getBinancePositioningHistory, getBybitLongShortHistory, getOkxLongShortHistory } from '../services/leverageStressService';
import {
  buildChartData, LONG_SHORT_RANGES, mergeDailyPositioning, POSITIONING_RANGES, positioningWindow,
} from '../services/binancePositioning';

const LS_ID = 'dash_ls_chart';
const OI_ID = 'dash_oi_chart';
const LS_SERIES = [
  { key: 'accounts', label: 'Binance · Tài khoản', light: '#047857', dark: '#34d399' },
  { key: 'bybit', label: 'Bybit · Tài khoản', light: '#7e22ce', dark: '#c084fc' },
  { key: 'okx', label: 'OKX · Tài khoản', light: '#b45309', dark: '#fbbf24' },
  { key: 'positions', label: 'Binance · Vị thế Top Trader', light: '#1d4ed8', dark: '#60a5fa', borderDash: [5, 3] },
];

const loadOpenInterest = (range, force) => ({ oi: getBinancePositioningHistory('oi', range, force) });

function loadLongShort(range, force) {
  const binanceRange = range === '90D' ? '30D' : range;
  const requests = {
    accounts: getBinancePositioningHistory('accounts', binanceRange, force),
    positions: getBinancePositioningHistory('positions', binanceRange, force),
    bybit: getBybitLongShortHistory(range, force),
    okx: getOkxLongShortHistory(range, force),
  };
  if (range === '90D') {
    requests.archive = import('../services/binancePositioningArchive')
      .then(({ getBinancePositioningArchive }) => getBinancePositioningArchive());
  }
  return requests;
}

function usePositioningHistory(isActive, range, load) {
  const [view, setView] = useState(() => ({ asOf: Date.now(), byRange: {} }));
  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;
    const refresh = (force = false) => {
      for (const [key, request] of Object.entries(load(range, force))) {
        const update = (entry) => {
          if (cancelled) return;
          const asOf = Date.now();
          setView((previous) => ({
            asOf,
            byRange: {
              ...previous.byRange,
              [range]: { ...previous.byRange[range], [key]: entry },
            },
          }));
        };
        request.then(update, () => update(null));
      }
    };
    refresh();
    const timer = window.setInterval(() => refresh(true), LONG_SHORT_RANGES[range].ttl);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isActive, range, load]);

  const { archive, ...entries } = view.byRange[range] ?? {};
  return {
    archive,
    asOf: view.asOf,
    entries: Object.fromEntries(Object.entries(entries).map(([key, entry]) => {
      if (!entry || entry.expiresAt < view.asOf) return [key, null];
      const points = positioningWindow(entry.points, range, view.asOf);
      return [key, points.length ? { ...entry, points } : null];
    })),
  };
}

function RangeSelector({ range, ranges, label, onSelect }) {
  return (
    <div className="etf-timeframe-toggle" role="group" aria-label={label}>
      {Object.keys(ranges).map((key) => (
        <button type="button" key={key} aria-pressed={range === key} className={`toggle-btn ${range === key ? 'active' : ''}`} onClick={() => onSelect(key)}>{key}</button>
      ))}
    </div>
  );
}

function PositioningChart({ moduleId, title, tone, range, badge, data, options, loading, note, Chart, selector, children }) {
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
      <div className="positioning-toolbar">
        <span>{moduleId === LS_ID ? 'BTCUSDT Perpetual' : 'BTCUSDT Perpetual · Binance'}</span>
        {selector}
      </div>
      <div className="chart-body positioning-chart-body">
        {data ? <Chart data={data} options={options} role="img" aria-label={`${title} ${range}`} /> : (
          <div className="chart-empty font-mono" role="status">
            {loading ? 'Đang tải biểu đồ…' : 'Không có dữ liệu cho khung này.'}
          </div>
        )}
      </div>
      {note && <p className="leverage-note positioning-chart-note" role="status">{note}</p>}
      {children}
    </div>
  );
}

function LongShortChart({ isActive, theme, baseOptions }) {
  const [range, setRange] = useState('24H');
  const { archive, asOf, entries } = usePositioningHistory(isActive, range, loadLongShort);
  const history = Object.fromEntries(LS_SERIES.map(({ key }) => [key, entries[key]?.points ?? []]));
  if (range === '90D' && archive?.length) {
    for (const key of ['accounts', 'positions']) {
      history[key] = mergeDailyPositioning(
        archive.flatMap((row) => row[key] >= 0 && row[key] !== null ? [{ timestamp: row.timestamp, value: row[key] }] : []),
        history[key],
      );
    }
  }

  const latestAccountRatio = entries.accounts?.points.at(-1)?.value;
  const latestPositionRatio = entries.positions?.points.at(-1)?.value;
  const chartData = buildChartData(range, history, LS_SERIES.map(({ light, dark, ...series }) => ({
    ...series,
    borderColor: theme === 'light' ? light : dark,
    borderWidth: 2,
    spanGaps: false,
    pointRadius: ({ dataIndex, dataset }) => (
      dataset.data[dataIndex - 1] == null && dataset.data[dataIndex + 1] == null ? 3 : 0
    ),
  })), asOf);
  const options = {
    ...baseOptions,
    plugins: {
      ...baseOptions.plugins,
      legend: { display: true, labels: { color: baseOptions.scales.x.ticks.color, boxWidth: 12, padding: 14 } },
    },
  };

  const archivePending = range === '90D' && archive === undefined;
  const loading = archivePending || LS_SERIES.some(({ key }) => entries[key] === undefined);
  const notes = chartData ? LS_SERIES.flatMap(({ key, label }) => {
    if (entries[key] === undefined || (archivePending && (key === 'accounts' || key === 'positions'))) return [];
    const dataset = chartData.datasets.find((item) => item.label === label);
    if (!dataset) return [`${label} chưa có dữ liệu.`];
    if (entries[key]?.isStale) return [`${label} đang dùng dữ liệu lưu tạm.`];
    const samples = dataset.data.filter((value) => value !== null).length;
    return samples < chartData.labels.length ? [`${label} có ${samples}/${chartData.labels.length} mẫu.`] : [];
  }) : [];
  if (chartData && archivePending) notes.push('Đang tải lịch sử Binance từ kho lưu trữ…');

  return (
    <PositioningChart
      moduleId={LS_ID} title="Long/Short Ratio" tone="text-emerald" range={range}
      badge={latestAccountRatio != null ? `Binance ${latestAccountRatio.toFixed(3)}` : null}
      data={chartData} options={options} Chart={Line} note={notes.join(' ')} loading={loading}
      selector={<RangeSelector range={range} ranges={LONG_SHORT_RANGES} label="Khung lịch sử Long/Short Ratio" onSelect={setRange} />}
    >
      <details className="leverage-method">
        <summary>Cách đọc các đường Long/Short</summary>
        <p>Đường tài khoản của từng sàn lấy số tài khoản Long ròng chia cho số tài khoản Short ròng trên BTCUSDT Perpetual. Tỷ lệ trên 1 nghiêng Long, dưới 1 nghiêng Short.</p>
        <p>Vị thế Top Trader đo theo khối lượng vị thế Long và Short của 20% tài khoản Binance có số dư ký quỹ cao nhất.</p>
        {range === '90D' && <p>Các điểm Binance trước 30 ngày lấy từ kho Binance Vision. Khoảng trống thể hiện mẫu chưa có dữ liệu.</p>}
      </details>
      {latestPositionRatio != null && (
        <p className="positioning-latest leverage-note">L/S vị thế Top Trader gần nhất {latestPositionRatio.toFixed(3)}</p>
      )}
    </PositioningChart>
  );
}

function OpenInterestChart({ isActive, theme, baseOptions, openInterest }) {
  const [range, setRange] = useState('24H');
  const { asOf, entries } = usePositioningHistory(isActive, range, loadOpenInterest);
  const isLight = theme === 'light';
  const data = buildChartData(range, { oi: entries.oi?.points }, [{
    key: 'oi', label: 'OI (BTC)', borderRadius: 2, borderSkipped: false,
    backgroundColor: ({ dataIndex, dataset }) => {
      const previous = dataset.data[dataIndex - 1];
      const declines = previous != null && dataset.data[dataIndex] < previous;
      if (declines) return isLight ? '#be123c' : '#f43f5e';
      return isLight ? '#047857' : '#10b981';
    },
  }], asOf);

  return (
    <PositioningChart
      moduleId={OI_ID} title="Open Interest (BTC)" tone="text-amber" range={range}
      badge={openInterest > 0 ? `${(openInterest / 1000).toFixed(1)}K BTC hiện tại` : null}
      data={data} options={baseOptions} Chart={Bar} loading={entries.oi === undefined}
      note={entries.oi?.isStale ? 'Đang dùng OI lưu tạm do lần cập nhật gần nhất thất bại.' : null}
      selector={<RangeSelector range={range} ranges={POSITIONING_RANGES} label="Khung lịch sử Open Interest" onSelect={setRange} />}
    />
  );
}

export default function BinancePositioningCharts({ isActive, theme, getChartOpts, openInterest }) {
  const { isModuleHidden, getGroupOrder, MODULES_CONFIG } = useModuleVisibility();
  const showBoth = !isModuleHidden(LS_ID) && !isModuleHidden(OI_ID);
  const baseOptions = { ...getChartOpts(theme), animation: false };

  return (
    <div className={`charts-row positioning-charts ${showBoth ? '' : 'positioning-charts-single'}`}>
      {getGroupOrder('hft_ls_oi_pair').map((moduleId) => {
        if (isModuleHidden(moduleId)) return null;
        return (
          <SortableModuleItem key={moduleId} groupKey="hft_ls_oi_pair" itemId={moduleId} isHorizontal label={MODULES_CONFIG[moduleId]?.label} style={{ minWidth: 0 }}>
            {moduleId === LS_ID
              ? <LongShortChart isActive={isActive} theme={theme} baseOptions={baseOptions} />
              : <OpenInterestChart isActive={isActive} theme={theme} baseOptions={baseOptions} openInterest={openInterest} />}
          </SortableModuleItem>
        );
      })}
    </div>
  );
}
